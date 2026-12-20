// Film mode (?film=1): a scripted, frame-exact explainer on bridge power,
// rendered from the live scene. Nothing here runs on its own clock:
// window.film.renderAt(seconds) poses the scene, the camera and the text for
// that instant, so a recorder can step through it frame by frame.
//
//   0  The power gap: data centers are built faster than the grid connects.
//   1  What bridge power is.
//   2  How it works: the deployment, chapter by chapter, with a clock.
//   3  How power flows, equipment by equipment.
//   4  Reliability: N+1 and battery storage.
//   5  The bridge ends: the utility line arrives and the plant rolls on.
//   6  End card.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clockHours, prog } from './sequence.js';
import { buildFilmPower, filmPowerRoutes } from './film-power.js';
import { deploymentTime, filmCapacity, filmCues, filmFlowBeats } from './film-timeline.js';
import { buildDemobilization, demobilizationJobState, filmArrivalState } from './demobilization.js';
import { formatDuration, SITE_TYPES } from './plan.js';

const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const inOut = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const lerp = (a, b, k) => a + (b - a) * k;
// 0 before a, fades in over fi, holds, fades out over fo ending at b
function fade(t, a, b, fi = 0.5, fo = 0.5) {
  if (t <= a || t >= b) return 0;
  return Math.min(smooth((t - a) / fi), smooth((b - t) / fo));
}
function sph(target, az, el, dist, out = new THREE.Vector3()) {
  return out.set(target.x + dist * Math.cos(el) * Math.sin(az), target.y + dist * Math.sin(el), target.z + dist * Math.cos(el) * Math.cos(az));
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// ------------------------------------------------------------ overlay ----
function buildOverlay(d) {
  const root = document.createElement('div');
  root.id = 'film';
  root.innerHTML = `
    <div class="f-wash"></div>
    <div class="f-bug"><b>${esc(d.brand)}</b><span>Bridge power</span></div>

    <div class="f-hero f-a"><h2>AI data centers need power <em>now.</em></h2></div>

    <div class="f-chart">
      <div class="f-kicker">The power gap</div>
      <div class="f-row" data-r="0"><label>Build the data center</label><div class="f-track"><i class="f-bar f-bar-dc"></i><span class="f-val">18–24 months</span></div></div>
      <div class="f-row" data-r="1"><label>Connect it to the grid</label><div class="f-track"><i class="f-bar f-bar-grid"></i><i class="f-bar f-bar-grid2"></i><span class="f-val">4–7 years</span></div></div>
      <div class="f-axis">${[0, 1, 2, 3, 4, 5, 6, 7].map((y) => `<span style="left:${(y / 7) * 100}%">${y}${y === 7 ? ' yrs' : ''}</span>`).join('')}</div>
      <div class="f-gap"><div class="f-gap-band"></div><div class="f-gap-text">Illustrative power gap</div></div>
      <div class="f-src">Illustrative planning ranges. Source and site applicability pending verification.</div>
    </div>

    <div class="f-hero f-c"><div class="f-kicker">The answer</div><h1>Bridge power</h1><p>On-site generation for an illustrative <strong>${esc(d.demand)} MW</strong> customer requirement.</p></div>

    <div class="f-chapter"><div class="f-num"></div><div class="f-ch-body"><h3></h3><p></p></div><div class="f-ch-bar"><i></i></div></div>
    <div class="f-clock"><label>Prepared-site installation</label><div><b></b><small></small></div></div>
    <div class="f-stats"></div>

    <div class="f-flowhead"><div class="f-kicker">How it works</div><h3>From pipeline to data center</h3></div>
    <div class="f-chain">${d.chain
      .map((c, i) => `<div class="f-node${c.branch ? ' f-branch' : ''}" data-i="${i}">${c.branch ? '' : `<i>${i + 1}</i>`}<span>${esc(c.text)}</span></div>`)
      .join('')}</div>
    <div class="f-pointer"><div class="f-ring"></div><div class="f-stem"></div><div class="f-plabel"><b></b><span></span></div></div>

    <div class="f-cards">
      <div class="f-card"><div class="f-kicker">Reliability</div><h4>${esc(d.reliabilityTitle)}</h4><p>${esc(d.n1Line)}</p></div>
      <div class="f-card"><div class="f-kicker">Power quality</div><h4>Battery storage</h4><p>${esc(d.bessLine)}</p></div>
    </div>

    <div class="f-hero f-g1"><h2>When the utility connection is ready…</h2></div>
    <div class="f-hero f-g2"><h2>…the bridge rolls on to the next site.</h2></div>
    <div class="f-pill"><i></i>${esc(d.loadShort)} on grid power</div>

    <div class="f-end">
      <div class="f-tag">Pipeline to powerline</div>
      <h1>${esc(d.brand)}</h1>
      <p>Bridge power for data centers</p>
      ${d.customer ? `<div class="f-for">Prepared for ${esc(d.customer)}</div>` : ''}
      <small>Illustrative layout. Not for construction.</small>
    </div>
    <div class="f-fadeout"></div>`;
  document.body.appendChild(root);
  const q = (s) => root.querySelector(s);
  return {
    root,
    wash: q('.f-wash'),
    bug: q('.f-bug'),
    a: q('.f-a'),
    chart: q('.f-chart'),
    rows: [...root.querySelectorAll('.f-row')],
    barDC: q('.f-bar-dc'),
    barGrid: q('.f-bar-grid'),
    barGrid2: q('.f-bar-grid2'),
    vals: [...root.querySelectorAll('.f-val')],
    axis: q('.f-axis'),
    gap: q('.f-gap'),
    gapBand: q('.f-gap-band'),
    src: q('.f-src'),
    c: q('.f-c'),
    chapter: q('.f-chapter'),
    chNum: q('.f-num'),
    chH: q('.f-ch-body h3'),
    chP: q('.f-ch-body p'),
    chBar: q('.f-ch-bar i'),
    clock: q('.f-clock'),
    clockV: q('.f-clock b'),
    clockU: q('.f-clock small'),
    stats: q('.f-stats'),
    flowhead: q('.f-flowhead'),
    chain: q('.f-chain'),
    nodes: [...root.querySelectorAll('.f-node')],
    pointer: q('.f-pointer'),
    pB: q('.f-plabel b'),
    pS: q('.f-plabel span'),
    cards: [...root.querySelectorAll('.f-card')],
    g1: q('.f-g1'),
    g2: q('.f-g2'),
    pill: q('.f-pill'),
    end: q('.f-end'),
    fadeout: q('.f-fadeout'),
  };
}

function show(el, o, rise = 0) {
  el.style.opacity = o.toFixed(3);
  el.style.visibility = o > 0.001 ? 'visible' : 'hidden';
  if (rise) el.style.transform = `translateY(${((1 - smooth(o)) * rise).toFixed(1)}px)`;
}

// ------------------------------------------------------- utility line ----
// Transmission line that arrives from the horizon and lands on the customer
// substation's dead-end structure. Revealed by distance along the line.
function buildUtilityLine(L) {
  const cs = L.custSub;
  const end = new THREE.Vector3(cs.x + 22, 33, cs.z - 13);
  const poles = [];
  const n = 9;
  for (let i = 1; i <= n; i++) {
    poles.push(new THREE.Vector3(end.x - 40 - i * 18 - Math.sin(i * 0.7) * 30, 0, end.z - 120 - (i - 1) * 260));
  }
  poles.reverse(); // far -> near
  const tops = poles.map((p) => new THREE.Vector3(p.x, 62, p.z));
  tops.push(end);

  // poles: steel monopoles with a crossarm and three insulator strings
  const pg = [];
  const mono = new THREE.CylinderGeometry(1.5, 2.6, 64, 10);
  mono.translate(0, 32, 0);
  const arm = new THREE.BoxGeometry(1.2, 1.2, 26);
  arm.translate(0, 62.5, 0);
  const ins = new THREE.CylinderGeometry(0.45, 0.45, 4, 8);
  const poleParts = [mono, arm];
  for (const z of [-11, 0, 11]) poleParts.push(ins.clone().translate(0, 60, z));
  const poleGeo = mergeGeometries(poleParts.map((g) => g.toNonIndexed()));
  const poleMat = new THREE.MeshStandardMaterial({ color: '#8d97a1', roughness: 0.5, metalness: 0.3 });
  const poleMesh = new THREE.InstancedMesh(poleGeo, poleMat, n);
  poleMesh.castShadow = true;
  poleMesh.frustumCulled = false;

  // conductors: thin tubes with a sag, distance-tagged for the reveal
  const parts = [];
  let total = 0;
  const spans = [];
  for (let i = 0; i < tops.length - 1; i++) {
    const a = tops[i];
    const b = tops[i + 1];
    const len = a.distanceTo(b);
    spans.push({ a, b, d0: total, len });
    total += len;
  }
  for (const zo of [-11, 0, 11]) {
    for (const sp of spans) {
      const pts = [];
      for (let k = 0; k <= 10; k++) {
        const u = k / 10;
        const p = sp.a.clone().lerp(sp.b, u);
        p.y += -Math.sin(u * Math.PI) * Math.min(14, sp.len * 0.05) - 1.5;
        const zz = sp.b === end ? zo * (1 - u) + (zo / 11) * 4 * u : zo;
        p.z += 0;
        p.x += 0;
        // conductors spread across the crossarm (crossarm runs along z)
        p.z += zz;
        pts.push(p);
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const tube = new THREE.TubeGeometry(curve, 20, 0.8, 6, false).toNonIndexed();
      const pos = tube.attributes.position;
      const dist = new Float32Array(pos.count);
      for (let v = 0; v < pos.count; v++) {
        // approximate distance along the line by projecting onto the span
        const px = pos.getX(v);
        const pz = pos.getZ(v);
        const ab = new THREE.Vector2(sp.b.x - sp.a.x, sp.b.z - sp.a.z);
        const u = Math.max(0, Math.min(1, ((px - sp.a.x) * ab.x + (pz - sp.a.z) * ab.y) / ab.lengthSq()));
        dist[v] = sp.d0 + u * sp.len;
      }
      tube.setAttribute('aDist', new THREE.BufferAttribute(dist, 1));
      tube.deleteAttribute('uv');
      parts.push(tube);
    }
  }
  const wireGeo = mergeGeometries(parts);
  const uni = { uBuilt: { value: 0 }, uGlow: { value: 0 } };
  const wireMat = new THREE.MeshStandardMaterial({ color: '#56616b', roughness: 0.4, metalness: 0.4, emissive: new THREE.Color('#33d6f5') });
  wireMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = 'attribute float aDist;\nvarying float vDist;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvDist = aDist;');
    sh.fragmentShader =
      'uniform float uBuilt; uniform float uGlow; varying float vDist;\n' +
      sh.fragmentShader
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vDist > uBuilt) discard;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= uGlow * (0.6 + 0.4 * smoothstep(uBuilt - 260.0, uBuilt, vDist));');
  };
  const wires = new THREE.Mesh(wireGeo, wireMat);
  wires.frustumCulled = false;
  const group = new THREE.Group();
  group.add(poleMesh, wires);
  group.visible = false;
  const m = new THREE.Matrix4();
  const hide = new THREE.Matrix4().makeScale(0, 0, 0);
  return {
    group,
    total,
    set(k, glow) {
      group.visible = k > 0;
      const built = k * (total + 40);
      uni.uBuilt.value = built;
      uni.uGlow.value = glow;
      // each pole rises just before the wire reaches it
      let d = 0;
      for (let i = 0; i < n; i++) {
        if (i > 0) d += spans[i - 1].len;
        const p = smooth((built - d + 120) / 120);
        if (p <= 0) poleMesh.setMatrixAt(i, hide);
        else {
          m.makeScale(1, p, 1).setPosition(poles[i].x, 0, poles[i].z);
          poleMesh.setMatrixAt(i, m);
        }
      }
      poleMesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// -------------------------------------------------------------- setup ----
export function setupFilm(ctx) {
  const { world, director, plant, nets, decor, dust, renderer, plan, seq, cfg } = ctx;
  const L = plan.layout;
  const T = seq.T;
  const o = L.offset;
  const W = (x, y, z) => new THREE.Vector3(x + o.x, y, z + o.z);
  const fullWidthShot = Math.min(1.9, Math.max(1, 1.3 / director.persp.aspect));
  const R = director.R * fullWidthShot;
  const S = director.S.clone();
  const pts = director.pts;
  const bessC = L.bop.bess.length
    ? W(L.bop.bess.reduce((a, p) => a + p.x, 0) / L.bop.bess.length, 4, L.bop.bess.reduce((a, p) => a + p.z, 0) / L.bop.bess.length)
    : W(L.bop.x0 + 15, 4, -40);
  const subW = L.custSub ? W(L.custSub.x, 0, L.custSub.z) : pts.load.clone();
  plant.holdSub = true;

  const short = (SITE_TYPES.find((s) => s.id === cfg.site) || SITE_TYPES[0]).short;
  const capacity = filmCapacity(plan);
  const chain = [
    { text: 'Gas pipeline', title: 'Gas pipeline tap', line: 'Fuel arrives from the nearby pipeline.', pos: W(L.gas.entry.x, 8, L.gas.entry.z) },
    { text: 'Fuel conditioning', title: 'Fuel gas conditioning', line: 'Gas is metered, filtered and heated.', pos: W(L.gas.skid.x, 10, L.gas.skid.z) },
    { text: 'Turbine-generators', title: `${plan.unit.name} turbine-generators`, line: `${plan.count} mobile units provide ${capacity.installed} MW ${capacity.basis}.`, pos: pts.plant.clone().setY(20) },
    { text: 'Step-up transformers', title: 'Step-up transformers', line: 'Voltage is raised for distribution.', pos: W(L.island.transformers[0].x, 10, L.island.transformers[0].z) },
    { text: 'Switchgear', title: 'Medium-voltage switchgear', line: 'Collects every unit onto one bus.', pos: W(L.island.switchgear[0].x, 10, L.island.switchgear[0].z) },
    ...(L.custSub ? [{ text: 'Customer substation', title: 'Customer substation', line: 'The customer point of delivery.', pos: subW.clone().setY(24) }] : []),
    { text: short, title: short, line: 'Receives power from the site distribution system.', pos: pts.load.clone().setY(30) },
  ];
  if (L.bop.bess.length) {
    chain.push({ text: 'Battery storage', title: `Battery storage · ${L.bop.bessMW} MW`, line: 'Parallel resource on the electrical bus.', pos: bessC.clone().setY(10), branch: true });
  }
  const ov = buildOverlay({
    brand: cfg.brand || 'Life Cycle Power',
    customer: cfg.customer,
    loadShort: short,
    chain,
    demand: capacity.demand,
    reliabilityTitle: capacity.reliabilityTitle,
    n1Line: capacity.reliabilityLine,
    bessLine: L.bop.bess.length
      ? `${L.bop.bessMW} MW power · ${L.bop.bessMWh} MWh energy. Illustrative transient support on the distribution bus.`
      : '',
  });
  ov.stats.innerHTML = `<div><b>${capacity.demand}</b><span>MW customer demand</span></div><div><b>${capacity.fleet}</b><span>MW turbine-generators</span></div><div><b>${capacity.installed}</b><span>MW installed · ${capacity.basis}</span></div><div><b>${capacity.remaining}</b><span>MW with one unavailable</span></div>`;

  const powerDiagram = buildFilmPower(world.site, filmPowerRoutes(plan));
  const line = L.custSub ? buildUtilityLine(L) : null;
  if (line) world.site.add(line.group);

  // ---------------------------------------------------------- timeline ----
  const tA = 0;
  const cue = filmCues(window.lcpFilmCueOverrides);
  const { gap: tB, bridge: tC, deploy: tD, flow: tE, reliability: tF, utility: tG, endCard: tH, duration } = cue;
  const demob = buildDemobilization(seq, L);
  const hero = demob.hero;
  const heroP = W(hero.cx, 10, hero.cz);
  const roadP = W(demob.east - 80, 5, demob.roadZ);
  const flowBeats = filmFlowBeats(cue, Boolean(L.custSub));
  const electrical = {
    title: 'Transformers and switchgear',
    line: 'Step up the voltage, then collect power on the distribution bus.',
    pos: chain[3].pos.clone().lerp(chain[4].pos, 0.5),
  };

  // chapters, on the deploy clock
  const firstPlaced = Math.min(...seq.jobs.map((j) => j.tPlaced));
  const chapters = [
    { a: 0.2, b: firstPlaced - 0.6, h: 'Roll in', p: 'A trailer-mounted turbine-generator arrives by road.' },
    { a: firstPlaced - 0.6, b: T.skids[0], h: 'Set up', p: `Positioning and setup for the ${plan.unit.name} fleet on a prepared site.` },
    { a: T.skids[0], b: T.gas[0], h: 'Connect', p: 'Site equipment is positioned for fuel and electrical connection.' },
    { a: T.gas[0], b: T.spool[0], h: 'Fuel', p: 'Pipeline gas is conditioned and piped to every unit.' },
    { a: T.spool[0], b: T.load[0], h: 'Start', p: 'The turbines spin up and prepare to synchronize.' },
    { a: T.load[0], b: T.end, h: 'Power', p: `The ${short.toLowerCase()} is online.` },
  ];

  // ------------------------------------------------------------ camera ----
  const pose = (tgt, az, el, dist) => ({ tgt: tgt.clone(), az, el, dist });
  const k0 = { tgt: S.clone(), az: -0.55, el: 0.4, dist: 1.6 * R }; // = director's first keyframe
  const powerCenter = pts.load.clone().lerp(pts.island, 0.48);
  const flowCenter = S.clone().lerp(pts.plant, 0.17);
  const shots = [
    { t0: tA, t1: tB + 0.6, from: pose(pts.load, 0.95, 0.1, 0.95 * R), to: pose(pts.load, 0.62, 0.17, 0.62 * R) },
    { t0: tB, t1: tC + 0.6, from: pose(S, 0.35, 0.5, 1.55 * R), to: pose(S, 0.05, 0.55, 1.45 * R) },
    { t0: tC, t1: tD, from: pose(S, -0.2, 0.16, 1.25 * R), to: k0 },
    { t0: tD, t1: cue.setFleet, director: true },
    { t0: cue.setFleet, t1: cue.energize, director: true, cut: true },
    { t0: cue.energize, t1: tE, cut: true, from: pose(powerCenter, -0.5, 0.32, 0.98 * R), to: pose(pts.load, -0.4, 0.25, 0.73 * R) },
    { t0: tE, t1: tF + 0.6, cut: true, from: pose(flowCenter, 0.3, 0.68, 1.5 * R), to: pose(S.clone().lerp(pts.island, 0.35), 0.06, 0.64, 1.22 * R) },
    { t0: tF, t1: tG + 0.6, from: pose(pts.island.clone().lerp(pts.plant, 0.45), -0.95, 0.22, 0.62 * R), to: pose(pts.island.clone().lerp(pts.plant, 0.45), -0.62, 0.27, 0.56 * R) },
    { t0: tG, t1: cue.prepare, from: pose(S.clone().lerp(subW, 0.3), 0.75, 0.32, 1.9 * R), to: pose(S.clone().lerp(subW, 0.3), 0.5, 0.4, 1.75 * R) },
    { t0: cue.prepare, t1: cue.convoy, cut: true, from: pose(heroP, -0.23, 0.17, Math.max(100, 0.23 * R)), to: pose(heroP, -0.12, 0.2, Math.max(100, 0.23 * R)) },
    { t0: cue.convoy, t1: cue.clear, cut: true, from: pose(roadP, 0.42, 0.28, 0.72 * R), to: pose(roadP.clone().add(new THREE.Vector3(110, 0, 0)), 0.24, 0.29, 0.72 * R) },
    { t0: cue.clear, t1: tH, cut: true, from: pose(S, 0.54, 0.48, 1.65 * R), to: pose(S, 0.54, 0.48, 1.65 * R) },
    { t0: tH, t1: duration, from: pose(S, 0.12, 0.42, 1.8 * R), to: pose(S, 0.02, 0.5, 1.9 * R) },
  ];
  const BL = 1.4; // blend between shots
  const _p = new THREE.Vector3();
  const _t = new THREE.Vector3();
  const _p2 = new THREE.Vector3();
  const _t2 = new THREE.Vector3();
  function shotPose(sh, t, outP, outT) {
    if (sh.director) {
      director._hermite(deploymentTime(t, seq, cue), outP, outT);
      return;
    }
    const k = inOut((t - sh.t0) / (sh.t1 - sh.t0));
    outT.lerpVectors(sh.from.tgt, sh.to.tgt, k);
    sph(outT, lerp(sh.from.az, sh.to.az, k), lerp(sh.from.el, sh.to.el, k), lerp(sh.from.dist, sh.to.dist, k), outP);
  }
  function cameraAt(t) {
    let i = shots.findLastIndex((shot) => t >= shot.t0);
    if (i < 0) i = 0;
    const current = shots[i];
    shotPose(current, t, _p, _t);
    if (i && !current.cut && t < current.t0 + BL) {
      shotPose(shots[i - 1], t, _p2, _t2);
      const w = smooth((t - current.t0) / BL);
      _p.lerp(_p2, 1 - w);
      _t.lerp(_t2, 1 - w);
    }
    const cam = director.persp;
    cam.position.copy(_p);
    cam.lookAt(_t);
    cam.updateMatrixWorld();
  }

  // ------------------------------------------------------------- scene ----
  let lastShadowPose;
  function sceneAt(t) {
    const st = deploymentTime(t, seq, cue);
    const tPower = prog(t, cue.energize, cue.powered);
    const generation = 1 - smooth(prog(t, cue.unload, cue.shutdown));
    const filmPose = t >= cue.unload ? {
      job: (job, result) => demobilizationJobState(job, demob, cue, t, result),
      generation,
      skidsClear: t >= cue.clear,
    } : {
      job: (job, result) => filmArrivalState(job, hero, seq, cue, st, t, result),
      generation: 1,
    };
    plant.apply(st, t, st, filmPose);
    // The directional shadow camera is fixed. Reuse its map only when
    // all shadow casters are at the same static pose, even after a seek.
    const shadowPose = t < cue.deploy ? 'bare'
      : t >= cue.flow && t < cue.utility ? 'operating'
      : t >= cue.clear ? 'cleared' : t;
    if (shadowPose !== lastShadowPose) {
      renderer.shadowMap.needsUpdate = true;
      lastShadowPose = shadowPose;
    }
    dust.update(plant.dust, renderer.domElement.height, t);
    const flow = t >= cue.energize && t < cue.reliability;
    nets.update(seq, st, flow, t, renderer.domElement.height, false);
    if (nets.cabMesh) nets.cabMesh.visible = false;
    powerDiagram.update(t, cue);
    if (t >= cue.disconnect) nets.group.visible = false;
    else nets.group.visible = true;
    decor.load.setPower(tPower, t);
    if (line) line.set(inOut(prog(t, cue.utility, cue.gridOn)), smooth(prog(t, cue.gridOn, cue.unload)));
    return st;
  }

  // ----------------------------------------------------------- overlay ----
  const _s = new THREE.Vector3();
  function overlayAt(t, st) {
    const vw = window.innerWidth;
    const u = vw / 1920;
    show(ov.wash, Math.max(fade(t, tB, tC + 0.2, 0.7, 0.8) * 0.72, fade(t, -1, 3.8, 0.1, 1.2) * 0.1, fade(t, tH - 0.2, duration + 1, 0.7, 0.1)));
    show(ov.bug, fade(t, tD + 0.5, tH - 0.3, 0.8, 0.6));
    // act 0
    show(ov.a, fade(t, 0.5, tB - 0.1, 0.8, 0.6), 24 * u);
    // the gap chart
    const cA = fade(t, tB + 0.1, tC + 0.1, 0.6, 0.6);
    show(ov.chart, cA, 30 * u);
    show(ov.rows[0], smooth(prog(t, tB + 0.4, tB + 0.9)));
    show(ov.rows[1], smooth(prog(t, tB + 2.0, tB + 2.5)));
    const b1 = inOut(prog(t, tB + 0.7, tB + 1.9));
    ov.barDC.style.width = ((b1 * 2) / 7) * 100 + '%';
    const b2 = inOut(prog(t, tB + 2.3, tB + 4.2));
    ov.barGrid.style.width = ((Math.min(b2 * 7, 4) / 7) * 100).toFixed(2) + '%';
    ov.barGrid2.style.left = (4 / 7) * 100 + '%';
    ov.barGrid2.style.width = ((Math.max(0, b2 * 7 - 4) / 7) * 100).toFixed(2) + '%';
    show(ov.vals[0], smooth(prog(t, tB + 1.7, tB + 2.1)));
    show(ov.vals[1], smooth(prog(t, tB + 4.0, tB + 4.4)));
    show(ov.axis, smooth(prog(t, tB + 0.4, tB + 1.0)));
    show(ov.gap, smooth(prog(t, tB + 4.6, tB + 5.2)));
    ov.gapBand.style.transform = `scaleX(${smooth(prog(t, tB + 4.6, tB + 5.4)).toFixed(3)})`;
    show(ov.src, smooth(prog(t, tB + 1.0, tB + 1.6)) * 0.9);
    // what it is
    show(ov.c, fade(t, tC + 0.5, tD + 0.3, 0.7, 0.7), 30 * u);
    // chapters
    let ch = -1;
    if (t >= tD && t < tE + 0.2) ch = chapters.findIndex((c) => st >= c.a && st < c.b);
    const chO = fade(t, tD + 0.3, cue.energize + 0.3, 0.5, 0.5);
    if (ch >= 0) {
      const c = chapters[ch];
      const local = Math.min(fade(st, c.a, c.b, 0.35, 0.3), 1);
      ov.chNum.textContent = String(ch + 1).padStart(2, '0');
      ov.chH.textContent = c.h;
      ov.chP.textContent = c.p;
      ov.chBar.style.transform = `scaleX(${prog(st, c.a, c.b).toFixed(3)})`;
      show(ov.chapter, chO * local, 18 * u);
    } else show(ov.chapter, 0);
    // clock + final stats
    show(ov.clock, fade(t, tD + 0.8, tE + 0.6, 0.6, 0.5));
    if (t >= tD) {
      const h = clockHours(seq, plan, st);
      const d = formatDuration(Math.max(0, h));
      ov.clockV.textContent = 'T+ ' + d.value;
      ov.clockU.textContent = d.unit;
    }
    show(ov.stats, fade(t, cue.energize + 0.1, tE + 0.3, 0.6, 0.5), 22 * u);
    // flow chain
    const fo = fade(t, tE + 0.2, tF + 0.4, 0.6, 0.6);
    show(ov.flowhead, fo, 20 * u);
    show(ov.chain, fo, 20 * u);
    const focus = flowBeats.find((beat) => t >= beat.start && t < beat.end);
    ov.nodes.forEach((n, i) => {
      n.classList.toggle('on', chain[i].branch ? t >= cue.distribution : Boolean(focus && i <= focus.nodes.at(-1)));
      n.classList.toggle('cur', Boolean(focus?.nodes.includes(i)));
    });
    const battery = chain.find((node) => node.branch);
    const powerPointer = fo > 0 && focus;
    const batteryPointer = battery ? fade(t, cue.battery, tG - 0.15, 0.45, 0.45) : 0;
    if (powerPointer || batteryPointer) {
      const c = batteryPointer ? battery : focus.nodes.length > 1 ? electrical : chain[focus.nodes[0]];
      _s.copy(c.pos).project(director.persp);
      const x = (_s.x * 0.5 + 0.5) * vw;
      const y = (-_s.y * 0.5 + 0.5) * window.innerHeight;
      ov.pointer.style.left = x.toFixed(1) + 'px';
      ov.pointer.style.top = y.toFixed(1) + 'px';
      ov.pointer.classList.toggle('f-ring-only', Boolean(batteryPointer));
      ov.pointer.classList.toggle('below', y < Math.max(95, 465 * u));
      ov.pointer.classList.toggle('al', x < 300 * u);
      ov.pointer.classList.toggle('ar', x > vw - 300 * u);
      ov.pB.textContent = c.title;
      ov.pS.textContent = c.line;
      const inView = _s.z > -1 && _s.z < 1 && x > 22 && x < vw - 22 && y > 44 && y < window.innerHeight * 0.78;
      show(ov.pointer, inView ? batteryPointer || fo * fade(t, focus.start, focus.end, 0.18, 0.18) : 0);
    } else show(ov.pointer, 0);
    // reliability cards
    show(ov.cards[0], fade(t, tF + 0.3, tG + 0.2, 0.6, 0.5), 24 * u);
    show(ov.cards[1], L.bop.bess.length ? fade(t, cue.battery, tG + 0.2, 0.6, 0.5) : 0, 24 * u);
    // the bridge ends
    show(ov.g1, fade(t, tG + 0.25, cue.unload, 0.7, 0.6), 22 * u);
    show(ov.g2, fade(t, cue.prepare, tH + 0.2, 0.7, 0.6), 22 * u);
    show(ov.pill, fade(t, cue.gridOn, tH + 0.2, 0.5, 0.5));
    // end card
    show(ov.end, fade(t, tH, duration + 1, 0.6, 0.1), 26 * u);
    show(ov.fadeout, smooth(prog(t, duration - 0.6, duration)));
  }

  function renderAt(t) {
    const st = sceneAt(t);
    cameraAt(t);
    overlayAt(t, st);
    renderer.render(world.scene, director.persp);
  }

  // markers for the soundtrack and the recorder
  const marks = { tB, tC, tD, tE, tF, tG, tH, duration, power: cue.energize, powered: cue.powered, gridOn: cue.gridOn };
  window.film = { duration, marks, cues: cue, renderAt, ready: true };
  renderAt(0);
  return window.film;
}
