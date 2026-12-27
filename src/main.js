import './style.css';
import * as THREE from 'three';
import { World } from './world.js';
import { Director } from './camera.js';
import { SiteDecor } from './site.js';
import { Plant } from './plant.js';
import { Networks } from './networks.js';
import { Dust } from './effects.js';
import { computePlan, SITE_TYPES, formatDuration } from './plan.js';
import { buildSequence, clockHours, phaseLabel, prog } from './sequence.js';
import { UI, readConfig, writeConfig } from './ui.js';
import { setupFilm } from './film.js';

// ?film=1 turns the page into a frame-exact explainer film (see scripts/render-film.mjs)
const FILM = new URLSearchParams(location.search).has('film');
if (FILM) document.documentElement.classList.add('film');

const canvas = document.getElementById('scene');
const world = new World(canvas);
const renderer = world.renderer;
renderer.shadowMap.autoUpdate = false;
const director = new Director(world, canvas);
const decor = new SiteDecor(world, FILM);
const plant = new Plant(world.site);
const nets = new Networks(world.site);
const dust = new Dust(world.site);

let cfg = readConfig();
let plan = null;
let seq = null;
// equipment labels start on for wide screens, off on phones (less clutter)
const S = { t: 0, playing: false, deployed: false, flow: false, top: false, labels: !FILM && window.innerWidth >= 760, sel: -1, applied: -2, clock: 0 };
let dpr = Math.min(window.devicePixelRatio || 1, 2); // capped at 2

const ui = new UI(cfg, {
  onConfig: (c) => {
    cfg = c;
    writeConfig(cfg);
    scheduleRebuild();
  },
  onText: (c) => {
    cfg = c;
    writeConfig(cfg);
    document.title = [cfg.brand || 'Life Cycle Power', cfg.customer, cfg.sitename].filter(Boolean).join(' · ');
  },
  onDeploy: deploy,
  onPlayPause: () => {
    if (!S.deployed) return deploy();
    if (S.playing) S.playing = false;
    else {
      if (S.t >= seq.T.end - 0.01) return deploy();
      S.playing = true;
      if (director.mode !== 'script') director.toScript(S.t);
    }
  },
  onSkip: () => {
    S.deployed = true;
    S.playing = false;
    S.t = seq.T.end;
    const p = new THREE.Vector3();
    const q = new THREE.Vector3();
    director.orbitPose(S.t, p, q);
    director.persp.position.copy(p);
    director.controls.target.copy(q);
    director.toFree(true);
    director.lastInteract = S.clock;
  },
  onScrubStart: () => {
    S.playing = false;
  },
  onScrub: (f) => {
    S.deployed = true;
    S.playing = false;
    S.t = f * seq.T.end;
    deselect();
    if (S.t < seq.T.end - 0.01) {
      if (director.mode !== 'script') director.toScript(S.t);
      if (director.blend) director.blend.dur = 0.0001;
    }
  },
  onFlow: () => {
    S.flow = !S.flow;
    ui.setPressed('btn-flow', S.flow);
    if (S.flow && S.t < seq.T.gas[1]) ui.toast('Flow appears once gas is in');
  },
  onTop: () => {
    S.top = !S.top;
    ui.setPressed('btn-top', S.top);
    director.setTop(S.top);
    world.setTopView(S.top);
    decor.dimGroup.visible = S.top;
  },
  onLabels: () => {
    S.labels = !S.labels;
    ui.setPressed('btn-labels', S.labels);
  },
  onShot: screenshot,
  onDeselect: () => deselect(),
  onLayout: () => setTimeout(resize, 400),
});

function deploy() {
  S.deployed = true;
  S.t = 0;
  S.playing = true;
  deselect();
  if (S.top) ui.h.onTop();
  director.toScript(0);
}

function deselect() {
  if (S.sel >= 0) {
    S.sel = -1;
    ui.showCard(plan, -1);
  }
}

// --------------------------------------------------------------- build ----
let rebuildTimer = null;
let lastRebuild = 0;
function scheduleRebuild() {
  const now = performance.now();
  clearTimeout(rebuildTimer);
  if (now - lastRebuild > 140) rebuild();
  else rebuildTimer = setTimeout(rebuild, 140);
}

ui.setPressed('btn-labels', S.labels);

function rebuild(first = false) {
  lastRebuild = performance.now();
  plan = computePlan(cfg);
  seq = buildSequence(plan);
  world.updateSite(plan);
  decor.build(plan);
  decor.dimGroup.visible = S.top;
  plant.build(plan, seq);
  nets.build(plan);
  director.setPlan(plan, seq);
  if (S.top) director.setTop(true);
  ui.setTotals(plan);
  S.sel = -1;
  ui.showCard(plan, -1);
  if (S.deployed) {
    S.t = seq.T.end;
    S.playing = false;
    if (director.mode === 'script') director.toFree(false);
  } else S.t = 0;
  if (first) {
    director.establishing();
    director.toFree(true);
  }
  S.applied = -2;
  renderer.shadowMap.needsUpdate = true;
}

// -------------------------------------------------------------- resize ----
function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  director.resize(w, h, FILM ? undefined : ui.insets());
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 300));

// ------------------------------------------------------------- picking ----
const ray = new THREE.Raycaster();
let down = null;
canvas.addEventListener(
  'pointerdown',
  (e) => {
    down = { x: e.clientX, y: e.clientY, t: performance.now() };
    // grabbing the view mid-sequence hands the camera to the user
    if (director.mode === 'script' && !S.top && e.isPrimary) {
      director.toFree(false);
      director.lastInteract = S.clock;
    }
  },
  { capture: true }
);
canvas.addEventListener('pointerup', (e) => {
  if (!down) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
  const dt = performance.now() - down.t;
  down = null;
  if (moved > 7 || dt > 600) return;
  const ndc = new THREE.Vector2((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, director.camera);
  const local = ray.ray.clone();
  local.origin.sub(world.site.position);
  const u = plant.pick(local, S.t);
  if (u < 0) return deselect();
  if (u === S.sel) return deselect();
  S.sel = u;
  ui.showCard(plan, u);
  const c = plant.unitCenter(u, new THREE.Vector3()).add(world.site.position);
  if (!S.top) director.focusOn(c, plan.layout.L);
});

// ---------------------------------------------------------- screenshot ----
function screenshot() {
  // frame the shot on the full canvas, not the UI-free area
  const inset = director.inset;
  director.resize(window.innerWidth, window.innerHeight, { left: 0, bottom: 0 });
  render();
  director.resize(window.innerWidth, window.innerHeight, inset);
  const src = renderer.domElement;
  const W = src.width;
  const H = src.height;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  g.drawImage(src, 0, 0);
  const k = W / window.innerWidth;
  // overlay labels currently on screen
  g.font = `600 ${12 * k}px system-ui, -apple-system, Segoe UI, sans-serif`;
  g.textBaseline = 'middle';
  for (const l of lastLabels) {
    if (!l.visible) continue;
    const tw = g.measureText(l.text).width;
    const x = l.x * k;
    const y = l.y * k;
    const isDim = (l.cls || '').includes('dim');
    const by = isDim ? y : y - 14 * k;
    if (!isDim) {
      // leader line from the label down to its anchor
      g.strokeStyle = 'rgba(51,214,245,0.8)';
      g.lineWidth = 1 * k;
      g.beginPath();
      g.moveTo(x, y - 3 * k);
      g.lineTo(x, y + (7 + (l.lead || 0)) * k);
      g.stroke();
    }
    g.save();
    if ((l.cls || '').includes('vertical')) {
      g.translate(x, by);
      g.rotate(-Math.PI / 2);
      g.translate(-x, -by);
    }
    g.fillStyle = 'rgba(10,14,18,0.86)';
    g.strokeStyle = isDim ? 'rgba(255,255,255,0.6)' : 'rgba(51,214,245,0.7)';
    g.lineWidth = 1 * k;
    const pw = tw + 16 * k;
    const ph = 22 * k;
    roundRect(g, x - pw / 2, by - ph / 2, pw, ph, 6 * k);
    g.fill();
    g.stroke();
    g.fillStyle = '#eef6fa';
    g.textAlign = 'center';
    g.fillText(l.text, x, by + 0.5);
    g.restore();
  }
  // caption band
  const bandH = Math.round(84 * k);
  const grad = g.createLinearGradient(0, H - bandH * 1.6, 0, H);
  grad.addColorStop(0, 'rgba(10,13,17,0)');
  grad.addColorStop(1, 'rgba(10,13,17,0.85)');
  g.fillStyle = grad;
  g.fillRect(0, H - bandH * 1.6, W, bandH * 1.6);
  const pad = 22 * k;
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  g.fillStyle = '#ffffff';
  g.font = `700 ${20 * k}px system-ui, -apple-system, Segoe UI, sans-serif`;
  const title = [cfg.brand || 'Life Cycle Power', cfg.customer, cfg.sitename].filter(Boolean).join('  ·  ');
  g.fillText(title, pad, H - pad - 26 * k);
  g.font = `500 ${14 * k}px system-ui, -apple-system, Segoe UI, sans-serif`;
  g.fillStyle = '#c9d5dd';
  const d = formatDuration(plan.hours);
  const stats = `${plan.count} × ${plan.unit.name} (${cfg.n1 ? 'N+1' : 'N'}${cfg.derate ? ', summer derate' : ''})  ·  ${plan.installedMW.toFixed(1)} MW installed  ·  ${plan.firmMW.toFixed(1)} MW firm  ·  ${plan.acres.toFixed(1)} acres  ·  power in ${d.value} ${d.unit}`;
  g.fillText(stats, pad, H - pad);
  g.textAlign = 'right';
  g.font = `500 ${11 * k}px system-ui, -apple-system, Segoe UI, sans-serif`;
  g.fillStyle = 'rgba(220,228,234,0.75)';
  g.fillText('Illustrative layout. Not for construction.', W - pad, H - pad);
  const name = [cfg.customer || 'site', plan.unit.name, `${cfg.mw}MW`].join('-').replace(/[^\w.-]+/g, '_');
  c.toBlob((blob) => {
    if (!blob) return ui.toast('Screenshot failed');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${name}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    ui.toast('Screenshot saved');
  }, 'image/png');
}
function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

// -------------------------------------------------------------- labels ----
let lastLabels = [];
const _cv = new THREE.Vector3();
const _p = new THREE.Vector3();
function project(pos, out) {
  _p.copy(pos).add(world.site.position);
  _p.project(director.camera);
  const vis = _p.z < 1 && _p.z > -1 && Math.abs(_p.x) < 1.2 && Math.abs(_p.y) < 1.2;
  out.x = (_p.x * 0.5 + 0.5) * window.innerWidth;
  out.y = (-_p.y * 0.5 + 0.5) * window.innerHeight;
  out.visible = vis;
  return out;
}
function updateLabels() {
  const list = [];
  if (S.sel >= 0 && plant.explode[S.sel] > 0.25) {
    const a = Math.min(1, (plant.explode[S.sel] - 0.25) / 0.5);
    plant.labels(S.sel).forEach((l, i) => list.push(project(l.pos, { id: 'u' + i, text: l.text, cls: '', alpha: a })));
  }
  // equipment callouts once the balance of plant has landed
  if (S.labels && !S.top && S.sel < 0 && S.t >= seq.T.skids[1] + 0.6) {
    const a = Math.min(1, (S.t - seq.T.skids[1] - 0.6) / 0.8);
    const ins = ui.insets();
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 15;
    plan.callouts.forEach((c, i) => {
      const l = project(_cv.set(...c.pos), { id: 'c' + i, text: c.text, cls: 'callout', alpha: a });
      // hide callouts that would sit under the panel
      const half = c.text.length * rem * 0.27;
      if (l.x - half < ins.left + 8 || l.x + half > window.innerWidth - 8) l.visible = false;
      list.push(l);
    });
  }
  if (S.top) decor.dimLabels().forEach((l, i) => list.push(project(l.pos, { id: 'd' + i, text: l.text, cls: l.cls })));
  // nudge labels apart so they never overlap (major dimensions stay put)
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 15;
  const h = rem * 1.85;
  const placed = list.filter((l) => (l.cls || '').includes('major'));
  placed.forEach((l) => (l.w = (l.cls.includes('vertical') ? 2 : l.text.length * rem * 0.55 + rem * 1.6)));
  const rest = list.filter((l) => !(l.cls || '').includes('major')).sort((p, q) => q.y - p.y);
  for (const it of rest) {
    const w = it.text.length * rem * 0.5 + rem * 1.3;
    it.w = w;
    const y0 = it.y;
    for (let k = 0; k < 12; k++) {
      const hit = placed.find((p) => Math.abs(p.x - it.x) < (p.w + w) / 2 + 4 && Math.abs(p.y - it.y) < h);
      if (!hit) break;
      it.y = hit.y - h;
    }
    it.lead = y0 - it.y; // drawn as a leader line back to the anchor
    placed.push(it);
  }
  lastLabels = list;
  ui.setLabels(list);
}

// ---------------------------------------------------------------- loop ----
let raf = 0;
let last = 0;
let perfAcc = 0;
let perfN = 0;
let perfStart = 0;

function render() {
  renderer.render(world.scene, director.camera);
}

function frame(now) {
  raf = requestAnimationFrame(frame);
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  S.clock += dt;
  const T = seq.T;

  if (S.playing) {
    S.t += dt;
    if (S.t >= T.end) {
      S.t = T.end;
      S.playing = false;
    }
  }
  director.update(S.t, dt, S.clock);

  // exploded view easing
  let moving = false;
  const ex = plant.explode;
  for (let u = 0; u < ex.length; u++) {
    const target = u === S.sel ? 1 : 0;
    const d = target - ex[u];
    if (Math.abs(d) > 0.001) {
      ex[u] += d * Math.min(1, dt * 5.5);
      moving = true;
    } else ex[u] = target;
  }

  if (S.t !== S.applied || moving) {
    plant.apply(S.t, S.clock);
    renderer.shadowMap.needsUpdate = true;
    dust.update(S.t !== S.applied ? plant.dust : [], window.innerHeight * dpr, S.clock);
    S.applied = S.t;
  } else {
    plant.shimmerMat.uniforms.uTime.value = S.clock;
    if (plant.dust.length) {
      plant.dust.length = 0;
      dust.update([], window.innerHeight * dpr, S.clock);
    }
  }
  nets.update(seq, S.t, S.flow, S.clock, window.innerHeight * dpr);
  decor.load.setPower(prog(S.t, T.load[0], T.load[1]), S.clock);
  world.update(S.clock);

  // HUD
  ui.setTimeline(S.t, T.end, S.playing, S.deployed ? phaseLabel(seq, S.t) : 'Ready to deploy', clockHours(seq, plan, S.t));
  const short = SITE_TYPES.find((s) => s.id === cfg.site).short;
  if (S.t >= T.load[1]) ui.setStatus('on', `${short} powered`);
  else if (S.t >= T.load[0]) ui.setStatus('energizing', `Energizing ${short.toLowerCase()}`);
  else if (S.t >= T.spool[0]) ui.setStatus('energizing', 'Turbines spooling up');
  else if (S.t >= T.gas[0]) ui.setStatus('energizing', 'Gas in');
  else ui.setStatus('off', `${short} offline`);
  updateLabels();

  render();

  // adaptive resolution: step down if we can't hold ~40 fps
  if (now - perfStart > 2500) {
    perfAcc += dt;
    perfN++;
    if (perfN >= 90) {
      const avg = perfAcc / perfN;
      if (avg > 0.026 && dpr > 1) {
        dpr = Math.max(1, dpr - 0.25);
        resize();
        perfStart = now;
      }
      perfAcc = 0;
      perfN = 0;
    }
  }
}

document.addEventListener('visibilitychange', () => {
  if (FILM) return;
  if (document.hidden) {
    cancelAnimationFrame(raf);
    raf = 0;
  } else if (!raf) {
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
});

// ---------------------------------------------------------------- boot ----
rebuild(true);
resize();
director.establishing();
if (FILM) {
  // no live loop: the recorder calls window.film.renderAt(t) for each frame
  setupFilm({ world, director, plant, nets, decor, dust, renderer, plan, seq, cfg });
  // Film frames must never contain the interactive loading fade.
  document.getElementById('loading').remove();
} else {
  writeConfig(cfg);
  ui.h.onText(cfg);
  last = performance.now();
  perfStart = last;
  raf = requestAnimationFrame((t) => {
    frame(t);
    requestAnimationFrame(() => document.getElementById('loading').classList.add('done'));
  });
}

// Small hook for automated checks and screenshots (harmless in production).
window.lcp = {
  get state() {
    return { ...S, end: seq.T.end, T: seq.T, count: plan.count };
  },
  setTime(t) {
    S.deployed = true;
    S.playing = false;
    S.t = Math.max(0, Math.min(seq.T.end, t));
    if (S.t < seq.T.end) {
      if (director.mode !== 'script') director.toScript(S.t);
      director.blend = null;
    }
  },
  deploy,
  skip: () => ui.h.onSkip(),
  plan: () => plan,
  select(u) {
    if (u < 0) return deselect();
    S.sel = u;
    ui.showCard(plan, u);
    director.focusOn(plant.unitCenter(u, new THREE.Vector3()).add(world.site.position), plan.layout.L);
  },
  top: () => ui.h.onTop(),
  flow: () => ui.h.onFlow(),
};
