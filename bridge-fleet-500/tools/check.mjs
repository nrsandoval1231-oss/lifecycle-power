// End-to-end check of the page from a plain static server, on the real GPU. The parts
// run in parallel; frame rate is measured afterwards, with nothing else on the GPU.
//   node check.mjs [--shots DIR] [--only NAME,NAME]      MODELS_DIR=... serves another models folder
import {createServer} from 'node:http';
import {readFile, mkdir} from 'node:fs/promises';
import {extname, join, normalize, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import {chromium} from 'playwright-core';

const root = fileURLToPath(new URL('..', import.meta.url));
const at = process.argv.indexOf('--shots');
const shots = resolve(at > 0 ? process.argv[at + 1] : join(tmpdir(), 'bridge-fleet-shots'));
await mkdir(shots, {recursive: true});

const TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.txt': 'text/plain'};
const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/\\/g, '/');
  if (path === '/favicon.ico') return res.writeHead(204).end();
  const models = process.env.MODELS_DIR && path.startsWith('/models/');
  const file = models ? join(process.env.MODELS_DIR, path.slice(8)) : join(root, path === '/' ? 'index.html' : path);
  try {
    const body = await readFile(file);
    res.writeHead(200, {'content-type': TYPES[extname(file)] || 'application/octet-stream'}).end(body);
  } catch { res.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const url = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch({channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']});
let failures = 0;
const sleep = ms => new Promise(done => setTimeout(done, ms));

async function open(view, {query = '', wait = true, before, ...options} = {}) {
  const context = await browser.newContext({viewport: view, ...(view.width < 768 ? {deviceScaleFactor: 3, isMobile: true, hasTouch: true} : {}), ...options});
  const page = await context.newPage();
  const problems = [], transfer = {bytes: 0, files: []};
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning' || /unavailable/.test(m.text())) problems.push(m.text()); });
  page.on('pageerror', e => problems.push(String(e)));
  page.on('requestfailed', r => problems.push('failed ' + r.url()));
  page.on('response', r => { if (r.status() >= 400) problems.push(r.status() + ' ' + r.url()); });
  const cdp = await context.newCDPSession(page);
  const names = new Map();
  await cdp.send('Network.enable');
  cdp.on('Network.requestWillBeSent', e => names.set(e.requestId, e.request.url));
  cdp.on('Network.loadingFinished', e => {
    const name = names.get(e.requestId);
    if (!name || /^(data|blob):/.test(name)) return;
    transfer.bytes += e.encodedDataLength;
    transfer.files.push([name.replace(url, ''), Math.round(e.encodedDataLength)]);
  });
  await before?.(page);
  await page.goto(url + query);
  if (wait) await page.waitForFunction(() => window.fleet3d, null, {timeout: 60000});
  return {context, page, cdp, problems, transfer};
}
/* until units and camera have come to rest */
async function rest(page) {
  let last = -1;
  for (let i = 0; i < 60; i++) {
    await sleep(250);
    const {distance, moving} = await page.evaluate(() => window.fleet3d.info());
    if (!moving && Math.abs(distance - last) < .5) break;
    last = distance;
  }
  await sleep(350);
}
const reporter = tag => (pass, what) => { if (!pass) failures++; console.log(`${pass ? 'ok  ' : 'FAIL'} [${tag}] ${what}`); };
const helpers = page => ({
  click: sel => page.locator(sel).first().click(),
  text: sel => page.locator(sel).innerText(),
  mw: async () => (await page.locator('#fleetdl dd').first().innerText()).replace(/\s+/g, ' '),
  info: () => page.evaluate(() => window.fleet3d.info()),
  positions: () => page.evaluate(() => window.fleet3d.positions())
});
const same = (a, b, only) => (only || a.map((_, i) => i)).every(i => Math.hypot(a[i][0] - b[i][0], a[i][1] - b[i][1]) < .5);

/* ---------------- the page's own behaviour ---------------- */
async function basics(tag, view, query) {
  const ok = reporter(tag);
  const {context, page, problems, transfer} = await open(view, {query});
  const {click, text, mw, info} = helpers(page);
  const shot = async name => { await page.screenshot({path: join(shots, `${view.width}x${view.height}-${name}.png`)}); };
  await rest(page);
  console.log(`     [${tag}] first view transfer ${(transfer.bytes / 1e6).toFixed(2)} MB (uncompressed server), ${JSON.stringify(await info())}`);
  if (view.width < 768) ok(transfer.bytes < 4e6, 'phone first view under 4 MB');
  await shot('01-yard');
  const check = await page.evaluate(() => window.selfCheck());
  ok(check.length === 8 && check.every(r => r.pass), `selfCheck ${check.filter(r => r.pass).length}/${check.length}`);

  for (const key of ['campus', 'three', 'five']) {
    await click(`[data-preset=${key}]`);
    await rest(page);
    ok(await page.locator(`[data-preset=${key}]`).getAttribute('aria-pressed') === 'true' && await mw() === '500 MW', `preset ${key}`);
    await shot(`02-${key}`);
  }
  await click('[data-preset=three]');
  const out = () => page.locator('.card output').first().innerText();
  const before = +await out();
  await click('.card .minus');
  const less = +await out();
  await click('.card .plus');
  ok(less === before - 1 && +await out() === before, 'steppers');
  await click('.card .rm');
  const cardsAfter = await page.locator('.card').count();
  await click('#add');
  ok(cardsAfter === 2 && await page.locator('.card').count() === 3, 'remove and add project');
  await click('#reset');
  await click('[data-preset=three]');
  await rest(page);
  await click('#energize');
  await sleep(1500);
  const mid = await mw();
  await shot('03-energizing');
  const label = await text('#energize');
  await click('#energize');
  ok(label === 'Skip' && mid !== '500 MW' && await mw() === '500 MW', `Energize (${mid} part way) and Skip`);
  await rest(page);

  /* tap to trip: a real click at the projected lamp, then at the body */
  for (const [what, h] of [['beacon', undefined], ['body', 9]]) {
    const target = await page.evaluate(h => {
      for (let u = 0; u < 9; u++) { const p = window.fleet3d.screenOf(u, h); if (p.hit === u && p.onTop && p.x > 0 && p.y > 0 && p.x < innerWidth && p.y < innerHeight) return {u, ...p}; }
      return null;
    }, h);
    ok(!!target, `a 35 MW unit is tappable by its ${what}`);
    if (!target) continue;
    await page.mouse.click(target.x, target.y);
    const tripped = await mw(), hint = await text('#hint');
    if (what === 'beacon') { await sleep(600); await shot('04-tripped'); }
    const again = await page.evaluate(([u, h]) => window.fleet3d.screenOf(u, h), [target.u, h]);
    await page.mouse.click(again.x, again.y);
    ok(tripped === '465 MW' && /offline/.test(hint) && await mw() === '500 MW', `tap-to-trip on the ${what} and restore (${tripped})`);
  }

  /* a lost context comes back and draws again */
  await click('#reset');
  await rest(page);
  await sleep(1500);
  const drawn = await page.screenshot();
  await page.evaluate(() => { const x = document.getElementById('view').getContext('webgl2').getExtension('WEBGL_lose_context'); x.loseContext(); setTimeout(() => x.restoreContext(), 500); });
  await sleep(3000);
  await shot('08-restored');
  ok(Math.abs((await page.screenshot()).length - drawn.length) / drawn.length < .03, 'context loss and restore');
  const footer = await page.evaluate(() => { const f = document.getElementById('foot'); return {over: f.scrollHeight - f.clientHeight, height: f.clientHeight}; });
  ok(footer.over <= 0, `footer fits (${JSON.stringify(footer)})`);
  ok(!problems.length, 'no console errors or failed requests ' + problems.join(' | '));
  await context.close();
}

/* ---------------- picking, against a raycast of the instanced meshes themselves ---------------- */
async function picks() {
  const ok = reporter('picks');
  const {context, page, problems} = await open({width: 1280, height: 760}, {query: '?tier=high'});
  const {click} = helpers(page);
  for (const key of ['campus', 'three', 'five']) {
    await click(`[data-preset=${key}]`);
    await rest(page);
    const r = await page.evaluate(async () => {
      const {Raycaster, Vector2, Vector3, Box3} = await import('./vendor/three.bundle.js');
      const {camera, units, beacons} = window.fleet3d.parts();
      const canvas = document.getElementById('view'), rect = canvas.getBoundingClientRect();
      const meshes = [...units.flat(), beacons];
      meshes.forEach(m => m.computeBoundingSphere());
      camera.updateMatrixWorld();
      const first = [0, 9, 17], ray = new Raycaster(), ndc = new Vector2(), v = new Vector3();
      const truth = (x, y) => {
        ndc.set((x - rect.left) / rect.width * 2 - 1, 1 - (y - rect.top) / rect.height * 2);
        ray.setFromCamera(ndc, camera);
        const h = ray.intersectObjects(meshes, false)[0];
        return !h ? null : h.object === beacons ? h.instanceId : first[units.findIndex(set => set.includes(h.object))] + h.instanceId;
      };
      /* a grid over each unit's screen box: bodies, the air above them and the gaps between */
      const points = [];
      window.fleet3d.positions().forEach(([px, pz], u) => {
        const t = u < 9 ? 0 : u < 17 ? 1 : 2, b = new Box3(), m = units[t][0].matrixWorld.clone();
        for (const mesh of units[t]) {
          mesh.getMatrixAt(u - first[t], m);
          mesh.geometry.computeBoundingBox();
          b.union(mesh.geometry.boundingBox.clone().applyMatrix4(m));
        }
        let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) {
          v.set(x, y, z).project(camera);
          const sx = rect.left + (v.x + 1) / 2 * rect.width, sy = rect.top + (1 - v.y) / 2 * rect.height;
          x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
        }
        for (let i = 0; i < 6; i++) for (let k = 0; k < 6; k++) points.push([x0 + (x1 - x0) * (i + .5) / 6, y0 + (y1 - y0) * (k + .5) / 6]);
      });
      const out = {points: 0, onUnit: 0, wrong: 0, forgiven: 0}, times = [];
      for (const [x, y] of points) {
        if (document.elementFromPoint(x, y) !== canvas) continue;
        const want = truth(x, y), from = performance.now(), got = window.fleet3d.pick(x, y);
        times.push(performance.now() - from);
        out.points++;
        if (want !== null) { out.onUnit++; if (got !== want) out.wrong++; }
        else if (got !== null) out.forgiven++;
      }
      times.sort((a, b) => a - b);
      const q = f => Math.round(times[Math.floor((times.length - 1) * f)] * 10) / 10;
      return {...out, medianMs: q(.5), p95Ms: q(.95), maxMs: q(1)};
    });
    ok(r.onUnit > 50 && r.wrong === 0, `${key}: ${r.wrong} wrong of ${r.onUnit} points on a unit (${r.points} points, ${r.forgiven} near misses forgiven); tap ${r.medianMs} ms median, ${r.p95Ms} p95, ${r.maxMs} max`);
  }
  ok(!problems.length, 'no console errors ' + problems.join(' | '));
  await context.close();
}

/* ---------------- tour, and every way out of stop 2 ---------------- */
/* share of the free rectangle that the three showcased packages cover, from their own vertices */
const measureFill = page => page.evaluate(async () => {
  const {Vector3} = await import('./vendor/three.bundle.js');
  const {camera, units} = window.fleet3d.parts();
  camera.updateMatrixWorld();
  const box = id => document.getElementById(id).getBoundingClientRect();
  const stage = box('stage'), canvas = box('view'), v = new Vector3(), m = camera.matrix.clone();
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  [4, 3, 4].forEach((instance, t) => {
    for (const mesh of units[t]) {
      mesh.getMatrixAt(instance, m);
      const p = mesh.geometry.getAttribute('position');
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(m).project(camera);
        const x = canvas.left + (v.x + 1) / 2 * canvas.width, y = canvas.top + (1 - v.y) / 2 * canvas.height;
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
    }
  });
  const compact = matchMedia('(max-width:767px),(max-height:540px)').matches;
  const free = {left: compact ? stage.left : box('panel').right, right: stage.right, top: compact ? Math.max(stage.top, box('head').bottom) : box('fleet').bottom, bottom: box('tourbox').top};
  const w = (x1 - x0) / (free.right - free.left), h = (y1 - y0) / (free.bottom - free.top);
  return {w: Math.round(w * 100) / 100, h: Math.round(h * 100) / 100, fill: Math.max(w, h), clear: x0 >= free.left && x1 <= free.right && y0 >= free.top && y1 <= free.bottom};
});

async function tour(tag, view, reducedMotion, exits = reducedMotion) {
  const full = reducedMotion || !exits;
  const ok = reporter(tag);
  const {context, page, problems} = await open(view, {reducedMotion: reducedMotion ? 'reduce' : 'no-preference', query: view.width < 768 ? '' : '?tier=high'});
  const {click, text, mw, info, positions} = helpers(page);
  const settle = () => reducedMotion ? sleep(400) : rest(page);
  const shot = async name => { await page.screenshot({path: join(shots, `${view.width}x${view.height}-${name}.png`)}); };
  const stop2 = async () => { await click('#tour'); await click('#tournext'); await settle(); };
  await rest(page);
  const yardPositions = await positions(), yard = (await info()).distance;
  await click('[data-preset=three]'); await settle();
  const threePositions = await positions();
  await click('#reset'); await click('#add'); await settle();
  const addPositions = await positions(), addMw = await mw();
  await click('#reset'); await settle();

  if (full) {
  await click('#tour'); await settle();
  const stop1 = (await info()).distance;
  await click('#tournext'); await settle();
  const distance2 = (await info()).distance, fill = await measureFill(page);
  await shot(reducedMotion ? '05-tour2-reduced' : '05-tour2');
  ok(distance2 < stop1 * .75, `stop 2 frames tighter (${Math.round(distance2)} ft against ${Math.round(stop1)} ft)`);
  ok(fill.fill > .78 && fill.fill < .87 && fill.clear, `stop 2 fill: width ${fill.w}, height ${fill.h} of the free area, clear of the UI ${fill.clear}`);
  for (let stop = 3; stop <= 5; stop++) {
    await click('#tournext'); await settle();
    ok((await text('#tourn')).startsWith(`Stop ${stop} of 5`), `tour stop ${stop}`);
    await shot(`06-tour${stop}`);
  }
  await click('#tournext'); await settle();
  ok(!(await page.locator('#tourbox').isVisible()) && await mw() === '0 MW' && same(await positions(), yardPositions), 'tour finishes and restores');
  }

  if (exits) {
  await stop2();
  ok(await page.locator('.card').count() === 0, 'no stepper exists at stop 2');
  await click('[data-preset=three]'); await settle();
  ok(await mw() === '500 MW' && same(await positions(), threePositions), `leave stop 2 by preset (${await mw()})`);
  await click('#reset'); await settle();
  await stop2();
  await click('#add'); await settle();
  ok(await mw() === addMw && same(await positions(), addPositions), `leave stop 2 by add project (${await mw()})`);
  await click('#reset'); await settle();
  await stop2();
  await click('#reset'); await settle();
  ok(await mw() === '0 MW' && same(await positions(), yardPositions) && !(await page.locator('#tourbox').isVisible()), 'leave stop 2 by Reset');
  await stop2();
  await page.waitForFunction(() => /^Stop 3/.test(document.getElementById('tourn').textContent), null, {timeout: 20000});
  await sleep(reducedMotion ? 400 : 3500);
  ok(same(await positions(), yardPositions, [4, 12, 21]) && await mw() === '35 MW', `leave stop 2 by auto-advance (${await mw()})`);
  await click('#tourend'); await settle();
  await stop2();
  await page.keyboard.press('Escape'); await settle();
  ok(same(await positions(), yardPositions) && await mw() === '0 MW' && Math.abs((await info()).distance - yard) / yard < .05, 'Escape ends the tour, units and framing return');
  }
  ok(!problems.length, 'no console errors ' + problems.join(' | '));
  await context.close();
}

/* ---------------- tiers, resolution, slow network ---------------- */
async function tiers() {
  const ok = reporter('tiers');
  const {context, page, problems} = await open({width: 1280, height: 760});
  const {info} = helpers(page);
  await rest(page);
  await sleep(1500);
  /* keep the view moving, so that frames are continuous */
  await page.evaluate(() => { const keys = ['campus', 'five', 'three']; let i = 0; window.mover = setInterval(() => document.querySelector(`[data-preset=${keys[i++ % 3]}]`).click(), 900); });
  await sleep(1500);
  await page.evaluate(() => new Promise(done => requestAnimationFrame(() => { const end = performance.now() + 700; while (performance.now() < end); done(); })));
  await sleep(4000);
  ok((await info()).low === false, 'one 700 ms hitch does not drop the tier');
  await page.evaluate(() => { window.burn = true; const step = () => { const end = performance.now() + 55; while (performance.now() < end); if (window.burn) requestAnimationFrame(step); }; requestAnimationFrame(step); });
  const swapped = await page.waitForFunction(() => window.fleet3d.info().low, null, {timeout: 30000}).then(() => true, () => false);
  ok(swapped, 'steady slowness swaps to _lo without a reload');
  await page.evaluate(() => { window.burn = false; clearInterval(window.mover); });
  await rest(page);
  const tappable = await page.evaluate(() => [...Array(27).keys()].some(u => window.fleet3d.screenOf(u).hit === u));
  ok(tappable, `_lo units still pick (${(await info()).triangles} triangles)`);
  await page.screenshot({path: join(shots, 'tier-swapped.png')});
  ok(!problems.length, 'no console errors ' + problems.join(' | '));
  await context.close();
}

async function resolution() {
  const ok = reporter('ratio');
  const {context, page, cdp} = await open({width: 1280, height: 760}, {deviceScaleFactor: 2, query: '?tier=high'});
  const {info} = helpers(page);
  const set = async deviceScaleFactor => { await cdp.send('Emulation.setDeviceMetricsOverride', {width: 1280, height: 760, deviceScaleFactor, mobile: false}); await sleep(1500); return (await info()).moveRatio; };
  await rest(page);
  const a = (await info()).moveRatio, b = await set(1), c = await set(2);
  ok(a === 2 && b === 1 && c === 2, `device ratio 2, 1, 2 gives ${a}, ${b}, ${c}`);
  await context.close();
  const big = await open({width: 2560, height: 1440}, {query: '?tier=high'});
  await rest(big.page);
  await sleep(1500);
  const px = await big.page.evaluate(() => { const c = document.getElementById('view'); return c.width * c.height; });
  ok(px <= 9.05e6 && px > 2560 * 1440, `resting frame at 2560x1440 is ${(px / 1e6).toFixed(2)} MP`);
  await big.context.close();
}

async function late() {
  const ok = reporter('late');
  const {context, page, problems} = await open({width: 1280, height: 760}, {wait: false,
    before: page => page.route('**/models/**', async route => { await sleep(17000); await route.continue(); })});
  const failed = await page.waitForFunction(() => /could not load/.test(document.getElementById('msg3d').textContent) && !document.getElementById('msg3d').hidden, null, {timeout: 25000}).then(() => true, () => false);
  ok(failed, 'models 17 s late: the failure message shows');
  const back = await page.waitForFunction(() => window.fleet3d && document.getElementById('msg3d').hidden && !document.getElementById('view').hidden, null, {timeout: 60000}).then(() => true, () => false);
  ok(back, 'and the view recovers');
  if (back) {
    await rest(page);
    await page.screenshot({path: join(shots, 'late-recovered.png')});
    ok((await page.evaluate(() => window.fleet3d.info().calls)) > 20, 'and draws the models');
  }
  ok(!problems.length, 'no console errors ' + problems.join(' | '));
  await context.close();
}

/* one at a time, so that neither steals the other's GPU time */
async function frameRate(view) {
  const {context, page} = await open(view);
  await rest(page);
  const result = await page.evaluate(async () => {
    const gaps = [];
    const measure = ms => new Promise(done => {
      let last = performance.now(), end = last + ms;
      const step = now => { gaps.push(now - last); last = now; now < end ? requestAnimationFrame(step) : done(); };
      requestAnimationFrame(step);
    });
    for (const key of ['campus', 'five', 'three', 'campus']) { document.querySelector(`[data-preset=${key}]`).click(); await measure(1100); }
    gaps.sort((a, b) => a - b);
    const gl = document.createElement('canvas').getContext('webgl2'), ext = gl.getExtension('WEBGL_debug_renderer_info');
    return {fps: Math.round(1000 * gaps.length / gaps.reduce((a, b) => a + b, 0)), p95ms: Math.round(gaps[Math.floor(gaps.length * .95)]), ...window.fleet3d.info(), gpu: gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)};
  });
  console.log(`     ${view.width}x${view.height} units moving:`, JSON.stringify(result));
  await context.close();
}

const desk = {width: 1280, height: 760}, phone = {width: 390, height: 780};
const parts = {
  desktop: () => basics('desktop', desk, '?tier=high'),
  phone: () => basics('phone', phone, ''),
  picks,
  'tour-desktop': () => tour('tour-desktop', desk, false),
  'tour-phone': () => tour('tour-phone', phone, false),
  'exits-desktop': () => tour('exits-desktop', desk, false, true),
  'exits-phone': () => tour('exits-phone', phone, false, true),
  'tour-reduced': () => tour('tour-reduced', desk, true),
  tiers,
  ratio: resolution,
  late
};
const only = process.argv.indexOf('--only') > 0 ? process.argv[process.argv.indexOf('--only') + 1].split(',') : Object.keys(parts).concat('fps');
const started = Date.now();
try {
  await Promise.all(Object.entries(parts).filter(([name]) => only.includes(name)).map(async ([name, run]) => {
    try { await run(); }
    catch (e) { failures++; console.log(`FAIL [${name}] ${e.message.split('\n')[0]}`); }
    console.log(`     [${name}] done at ${Math.round((Date.now() - started) / 1000)} s`);
  }));
  if (only.includes('fps')) for (const view of [desk, phone]) await frameRate(view);
} finally {
  await browser.close();
  server.close();
}
console.log(failures ? `${failures} FAILED` : 'all checks passed', `in ${Math.round((Date.now() - started) / 1000)} s - screenshots in`, shots);
process.exitCode = failures ? 1 : 0;
