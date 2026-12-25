// The 3D view: reads the page's state, moves each unit toward its slot and draws
// on demand. Repeated geometry is instanced: one InstancedMesh per package
// material, plus contact shadows, pad tiles, switchyards, beacons and cables.
import {
  Box3, BoxGeometry, BufferGeometry, Color, DynamicDrawUsage, Float32BufferAttribute, Fog, GridHelper, InstancedMesh, Line,
  LineBasicMaterial, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, NeutralToneMapping, OrbitControls, PCFShadowMap,
  PerspectiveCamera, PlaneGeometry, Raycaster, Scene, ShaderMaterial, ShadowMaterial, Vector2, Vector3, WebGLRenderer
} from '../vendor/three.bundle.js';
import {createSource} from './assets.js';
import {createEnvironment, createKeyLight, createMetalEnvironment, fitShadow} from './environment.js';
import {createMaterials, FT} from './materials.js';

const PAGE = 0xeef0f2;
const UNIT_MODELS = ['m35', 'smt130', 'smt60']; /* in TYPES order */
const TILE_CAPACITY = 2600;
const CABLE_CAPACITY = 27 * 2 + 5 * 3;

export async function createScene(app) {
  const {
    $, S, UNITS, UNIT_TYPE, TYPES, COUNTS, MAX_PROJECTS, SITES, YARD_RECT, COLORS, COMPACT, rm,
    clamp, setText, fmt, yardHome, unitTarget, padLayout, startOrder, unitOnline, computeNumbers, visibleRect, getTour, tripUnit
  } = app;
  const canvas = $('view'), stage = $('stage');

  /* ---- tier: _lo on phones, or when the fleet cannot hold 30 fps ---- */
  const forced = new URLSearchParams(location.search).get('tier');
  let low = forced ? forced === 'lo' : COMPACT.matches || matchMedia('(pointer:coarse)').matches;

  const renderer = new WebGLRenderer({canvas, antialias: true, alpha: false, powerPreference: 'high-performance'});
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const source = createSource();
  let assets = await source.loadAll(low);
  const scene = new Scene();
  scene.background = new Color(PAGE);
  scene.fog = new Fog(PAGE, 3000, 8000);
  const camera = new PerspectiveCamera(30, 1, 20, 20000);
  camera.position.set(900, 1100, 1300);
  let dirty = true, shadowDirty = true, lost = false;

  let environment = createEnvironment(renderer);
  scene.environment = environment.texture;
  scene.environmentIntensity = .58;
  const sun = createKeyLight(low ? 2048 : 4096);
  scene.add(sun, sun.target);

  /* the studio floor is the page colour itself, carrying only shadows and a barely-there grid that fog dissolves */
  const ground = new Mesh(new PlaneGeometry(12000, 12000), new ShadowMaterial({opacity: .17}));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -.5; ground.receiveShadow = true;
  const grid = new GridHelper(8000, 160, 0xe6e8eb, 0xe6e8eb);
  grid.position.y = -.7;
  /* the grid dissolves well before its own edge, so a low camera sees no horizon band */
  grid.material.transparent = true; grid.material.depthWrite = false;
  grid.material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec2 vGrid;\n' + shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vGrid = (modelMatrix * vec4(transformed, 1.0)).xz;');
    shader.fragmentShader = 'varying vec2 vGrid;\n' + shader.fragmentShader.replace('#include <fog_fragment>', '#include <fog_fragment>\n  gl_FragColor.a *= 1.0 - smoothstep(700.0, 2200.0, length(vGrid));');
  };
  scene.add(ground, grid);

  /* ---- instanced packages ---- */
  const materials = createMaterials();
  let metalEnvironment = createMetalEnvironment(renderer);
  materials.setMetalEnvironment(metalEnvironment.texture);
  const ZERO = new Matrix4().makeScale(0, 0, 0);
  const place = new Matrix4(), out = new Matrix4();
  function instanced(geometry, material, count) {
    const mesh = new InstancedMesh(geometry, material, count);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    for (let i = 0; i < count; i++) mesh.setMatrixAt(i, ZERO);
    return mesh;
  }
  const contactGeometry = c => {
    const g = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    /* image left is x0, top row is z0 */
    const uv = g.getAttribute('uv'), p = g.getAttribute('position');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) + .5, p.getZ(i) + .5);
    return g.scale((c.x1 - c.x0) * FT, 1, (c.z1 - c.z0) * FT).translate((c.x0 + c.x1) / 2 * FT, .14, (c.z0 + c.z1) / 2 * FT);
  };
  const contactMaterial = (texture, strength) => new ShaderMaterial({
    transparent: true, depthWrite: false, /* no polygonOffset: far out its slope factor is feet of depth, and the shadow draws over the model */
    uniforms: {map: {value: texture}, strength: {value: strength}},
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D map; uniform float strength; varying vec2 vUv; void main(){ vec2 e = smoothstep(vec2(0.0), vec2(0.04), vUv) * smoothstep(vec2(0.0), vec2(0.04), 1.0 - vUv); gl_FragColor = vec4(0.05, 0.07, 0.11, (1.0 - texture2D(map, vUv).r) * strength * e.x * e.y); }'
  });
  /* all the draws of one package: set(i, x, y, z, sx, sz) places or (with no x) hides instance i */
  function makeSet(name, count, {casts = true} = {}) {
    const asset = assets[name];
    const meshes = asset.parts.map(part => {
      const mesh = instanced(part.geometry, materials.get(part.material, asset.ao, !low, asset.wrap), count);
      mesh.castShadow = casts; mesh.receiveShadow = true;
      mesh.userData.part = part.matrix;
      return mesh;
    });
    let contact = null;
    if (asset.contact) {
      contact = instanced(contactGeometry(asset.contact), contactMaterial(asset.contact.texture, .72), count);
      contact.renderOrder = 1;
      meshes.push(contact);
    }
    scene.add(...meshes);
    return {
      meshes,
      set(i, x, y, z, sx = 1, sz = 1) {
        if (x === undefined) place.copy(ZERO);
        else place.makeScale(sx, 1, sz).setPosition(x, y, z);
        for (const mesh of meshes) {
          mesh.setMatrixAt(i, mesh === contact ? place : out.multiplyMatrices(place, mesh.userData.part));
          mesh.instanceMatrix.needsUpdate = true;
        }
      },
      count(n) { for (const mesh of meshes) mesh.count = n; },
      dispose() {
        scene.remove(...meshes);
        for (const mesh of meshes) mesh.dispose();
        if (contact) { contact.geometry.dispose(); contact.material.dispose(); }
      }
    };
  }

  const units = UNIT_TYPE.map((t, u) => {
    const h = yardHome(u);
    return {t, i: u - UNIT_TYPE.indexOf(t), x: h.x, z: h.z, tx: h.x, tz: h.z, moving: false};
  });
  let sets = null;
  const placeUnit = u => { const un = units[u]; sets.units[un.t].set(un.i, un.x, 0, un.z); };
  function makeSets() {
    sets = {
      units: UNIT_MODELS.map((name, t) => makeSet(name, COUNTS[t])),
      yards: makeSet('switchyard', MAX_PROJECTS),
      tiles: makeSet('pad_tile', TILE_CAPACITY, {casts: false})
    };
  }
  makeSets();
  const disposeSets = () => [...sets.units, sets.yards, sets.tiles].forEach(s => s.dispose());

  /* ---- beacons: a lamp at each package's manifest point, exact colours ---- */
  const beaconGeo = new BoxGeometry(4, 1.6, 7);
  const beacons = instanced(beaconGeo, new MeshBasicMaterial({toneMapped: false}), UNITS);
  const C_IDLE = new Color(0x9aa2ad), C_ON = new Color(0x1fbf5f), C_OFF = new Color(0xe20031);
  for (let u = 0; u < UNITS; u++) beacons.setColorAt(u, C_IDLE);
  scene.add(beacons);
  const beaconAt = u => assets[UNIT_MODELS[units[u].t]].beacon;
  function placeBeacon(u) {
    const un = units[u], b = beaconAt(u);
    beacons.setMatrixAt(u, place.makeTranslation(un.x + b.x, b.y, un.z + b.z));
    beacons.instanceMatrix.needsUpdate = true;
  }
  const move = u => { placeUnit(u); placeBeacon(u); };
  for (let u = 0; u < UNITS; u++) move(u);

  /* ---- yard outline, project pads, cables ---- */
  function rectLine(color) {
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(new Float32Array(15), 3));
    const l = new Line(geo, new LineBasicMaterial({color, toneMapped: false}));
    l.frustumCulled = false;
    return l;
  }
  function setRect(l, r, y) {
    const a = l.geometry.attributes.position.array;
    [[r.x0, r.z0], [r.x1, r.z0], [r.x1, r.z1], [r.x0, r.z1], [r.x0, r.z0]].forEach(([x, z], i) => { a[i * 3] = x; a[i * 3 + 1] = y; a[i * 3 + 2] = z; });
    l.geometry.attributes.position.needsUpdate = true;
  }
  const yardLine = rectLine(0x9aa2ad);
  setRect(yardLine, YARD_RECT, .4);
  scene.add(yardLine);
  const pads = SITES.map((_, i) => {
    const line = rectLine(COLORS[i]);
    line.visible = false;
    scene.add(line);
    return line;
  });
  /* slim flat ribbons: lit, never glowing */
  const cables = instanced(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({roughness: .55, metalness: .1}), CABLE_CAPACITY);
  cables.receiveShadow = true;
  const cOn = new Color(0xfdb918), cIdle = new Color(0xa7aeb8);
  for (let i = 0; i < CABLE_CAPACITY; i++) cables.setColorAt(i, cIdle);
  scene.add(cables);
  const CABLE_W = 1.3;

  /* concrete tiles stretched a little so that each pad rectangle is filled exactly */
  let tileKey = null;
  function layTiles(rects) {
    const key = JSON.stringify(rects);
    if (key === tileKey) return;
    tileKey = key;
    const size = assets.pad_tile.box.max.x - assets.pad_tile.box.min.x;
    let n = 0;
    for (const r of rects) {
      const w = r.x1 - r.x0, d = r.z1 - r.z0;
      const nx = Math.max(1, Math.round(w / size)), nz = Math.max(1, Math.round(d / size));
      for (let i = 0; i < nx; i++)
        for (let k = 0; k < nz && n < TILE_CAPACITY; k++)
          sets.tiles.set(n++, r.x0 + (i + .5) * w / nx, 0, r.z0 + (k + .5) * d / nz, w / nx / size, d / nz / size);
    }
    sets.tiles.count(n);
    shadowDirty = true;
  }

  /* ---- labels ---- */
  const labels = $('labels'), tagPool = [];
  function tag(i) {
    while (tagPool.length <= i) { const el = document.createElement('div'); el.className = 'tag'; el.innerHTML = '<i></i><span></span><b></b>'; labels.append(el); tagPool.push({el, w: new Vector3()}); }
    return tagPool[i];
  }
  let tagCount = 0, layouts = new Map();
  function writeTags() {
    let i = 0;
    const put = (color, name, text, x, y, z, off) => {
      const t = tag(i++);
      t.el.className = off ? 'tag off' : 'tag';
      t.el.children[0].style.background = color; t.el.children[0].hidden = !color;
      setText(t.el.children[1], name); setText(t.el.children[2], text);
      t.w.set(x, y, z); t.el.hidden = false; t.wd = t.el.offsetWidth;
    };
    const n = computeNumbers(S);
    if (n.fleet.free > 0.05) put('#9aa2ad', 'Home yard', fmt.mw(n.fleet.free), YARD_RECT.x0, 0, YARD_RECT.z0);
    S.projects.forEach((p, k) => { const r = layouts.get(p.id).rect; put(COLORS[p.site], p.name.trim() || 'Project', fmt.mw(n.projects[k].assigned), r.x0, 0, r.z0); });
    for (const u of S.tripped) { const b = beaconAt(u); put('', '', 'OFF', units[u].x + b.x, b.y + 4, units[u].z + b.z, true); }
    for (let k = i; k < tagCount; k++) tagPool[k].el.hidden = true;
    tagCount = i;
  }
  const proj = new Vector3();
  const toStage = v => {
    proj.copy(v).project(camera);
    return {x: (proj.x * .5 + .5) * stage.clientWidth, y: (-proj.y * .5 + .5) * stage.clientHeight, front: proj.z < 1};
  };
  function placeTags() {
    for (let k = 0; k < tagCount; k++) {
      const t = tagPool[k], {x, y, front} = toStage(t.w);
      const off = t.el.classList.contains('off');
      t.el.style.transform = off ? `translate(${Math.round(x)}px,${Math.round(y)}px) translate(-50%,-100%)` : `translate(${Math.round(x)}px,${Math.round(y)}px) translate(${x < t.wd + 4 ? '0' : '-100%'},-110%)`;
      t.el.style.visibility = front ? 'visible' : 'hidden';
    }
  }

  /* ---- camera: frame what is in use, inside the part of the stage the UI leaves free ---- */
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = .12;
  controls.maxPolarAngle = 1.42; controls.minDistance = 120; controls.maxDistance = 7000;
  controls.target.set(0, 0, 0);
  let auto = true;
  const goal = {t: new Vector3(), d: 2600};
  const fd = new Vector3(), fr = new Vector3(), fu = new Vector3(), fc = new Vector3(), UP = new Vector3(0, 1, 0);
  controls.addEventListener('start', () => { auto = false; });
  controls.addEventListener('change', () => { dirty = true; });
  function frameBox(b, margin = 20, min = 200) {
    const v = visibleRect(), H = stage.clientHeight || 1;
    const tan = Math.tan(camera.fov * Math.PI / 360), tanV = tan * v.h / H, tanH = tan * v.w / H;
    goal.t.set((b.x0 + b.x1) / 2, 0, (b.z0 + b.z1) / 2);
    /* fit the box as the camera sees it from its current angle */
    fd.copy(camera.position).sub(controls.target).normalize();
    fr.crossVectors(UP, fd).normalize(); fu.crossVectors(fd, fr);
    let hx = 0, hy = 0, dep = 0;
    for (const x of [b.x0 - margin, b.x1 + margin]) for (const z of [b.z0 - margin, b.z1 + margin]) for (const y of [0, 45]) {
      fc.set(x, y, z).sub(goal.t);
      hx = Math.max(hx, Math.abs(fc.dot(fr))); hy = Math.max(hy, Math.abs(fc.dot(fu))); dep = Math.max(dep, fc.dot(fd));
    }
    goal.d = clamp(Math.max(hx / tanH, hy / tanV) * 1.04 + dep, min, 6500);
    auto = true; dirty = true;
  }
  function inUseBox() {
    const b = {x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity};
    const add = r => { b.x0 = Math.min(b.x0, r.x0); b.x1 = Math.max(b.x1, r.x1); b.z0 = Math.min(b.z0, r.z0); b.z1 = Math.max(b.z1, r.z1); };
    if (startOrder(S).length < UNITS) add(YARD_RECT);
    for (const p of S.projects) { const l = layouts.get(p.id); add(l.rect); add({x0: l.yard.x - 20, x1: l.yard.x + 20, z0: l.yard.z - 14, z1: l.yard.z + 14}); }
    return b;
  }

  /* ---- tour stop 2: one unit of each size stands side by side in front of the yard (display only) ---- */
  const SHOWCASE = (() => {
    const front = YARD_RECT.z1 + 215, gap = 24; /* tractor ends line up */
    const picks = [4, 12, 21];
    const widths = [40, 20, 8.5];
    let x = -(widths.reduce((a, w) => a + w, 0) + gap * 2) / 2;
    const spots = new Map();
    picks.forEach((u, k) => {
      spots.set(u, {x: x + widths[k] / 2, z: front - TYPES[UNIT_TYPE[u]].len / 2});
      x += widths[k] + gap;
    });
    return {spots};
  })();
  const showcase = () => getTour()?.stop === 1;
  /* fit the three packages' own vertices, seen in perspective from the current angle, into the free rectangle */
  const FILL = .83;
  function frameShowcase() {
    const v = visibleRect(), H = stage.clientHeight || 1, tan = Math.tan(camera.fov * Math.PI / 360);
    const points = [], p = new Vector3();
    for (const [u, spot] of SHOWCASE.spots)
      for (const part of assets[UNIT_MODELS[units[u].t]].parts) {
        const position = part.geometry.getAttribute('position');
        for (let i = 0; i < position.count; i++) {
          p.fromBufferAttribute(position, i).applyMatrix4(part.matrix);
          points.push(p.x + spot.x, p.y, p.z + spot.z);
        }
      }
    fd.copy(camera.position).sub(controls.target).normalize();
    fr.crossVectors(UP, fd).normalize(); fu.crossVectors(fd, fr);
    const target = new Vector3(0, 0, YARD_RECT.z1 + 160);
    let d = 500;
    /* where the middle of the free rectangle lies from the camera's axis, in pixels, y up */
    const wantX = v.x + v.w / 2 - centre.x, wantY = centre.y - (v.y + v.h / 2);
    for (let pass = 0; pass < 12; pass++) {
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (let i = 0; i < points.length; i += 3) {
        fc.set(points[i], points[i + 1], points[i + 2]).sub(target);
        const k = H / 2 / tan / (d - fc.dot(fd)), x = fc.dot(fr) * k, y = fc.dot(fu) * k;
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
      const perPixel = d * tan * 2 / H;
      target.addScaledVector(fr, ((x0 + x1) / 2 - wantX) * perPixel).addScaledVector(fu, ((y0 + y1) / 2 - wantY) * perPixel);
      d = clamp(d * Math.max((x1 - x0) / v.w, (y1 - y0) / v.h) / FILL, 120, 6500);
    }
    goal.t.copy(target); goal.d = d;
    auto = true; dirty = true;
  }
  function reframe() {
    if (showcase()) frameShowcase();
    else frameBox(inUseBox());
  }

  /* ---- size, and resolution adapted to the frame rate ---- */
  let ratio = 0, cap = Infinity; /* cap: what the frame rate allows; the device sets the rest */
  const maxRatio = () => Math.min(devicePixelRatio || 1, low ? 1.75 : 2);
  /* at rest the high tier supersamples, up to about 9 megapixels */
  const stillRatio = () => low || ratio < maxRatio() ? ratio
    : Math.max(ratio, Math.min(2.5, Math.max(1.75, devicePixelRatio || 1), Math.sqrt(9e6 / (size.w * size.h))));
  let drawnRatio = 0, size = {w: 0, h: 0}, sized = false, centre = {x: 0, y: 0};
  function applySize(r) {
    if (!size.w || !size.h) return;
    if (sized && r === drawnRatio) return;
    drawnRatio = r; sized = true;
    renderer.setPixelRatio(r);
    renderer.setSize(size.w, size.h, false);
  }
  let dpr = 0;
  function resize() {
    dpr = devicePixelRatio;
    const W = stage.clientWidth, H = stage.clientHeight;
    if (!W || !H) return;
    size = {w: W, h: H}; sized = false;
    ratio = Math.min(maxRatio(), cap);
    camera.aspect = W / H;
    const v = visibleRect();
    centre = {x: Math.round(v.x + v.w / 2), y: Math.round(v.y + v.h / 2)}; /* where the camera's axis lands */
    camera.setViewOffset(W, H, Math.round(W / 2) - centre.x, Math.round(H / 2) - centre.y, W, H);
    camera.updateProjectionMatrix();
    dirty = true;
  }

  /* ---- sync: state to targets, pads, cables, beacons, tags ---- */
  const lit = new Matrix4();
  function sync(layout) {
    layouts = new Map(S.projects.map(p => [p.id, padLayout(p)]));
    const order = startOrder(S);
    for (let u = 0; u < UNITS; u++) {
      const t = (showcase() && SHOWCASE.spots.get(u)) || unitTarget(S, u, layouts), un = units[u];
      if (un.tx !== t.x || un.tz !== t.z) { un.tx = t.x; un.tz = t.z; un.moving = true; }
      beacons.setColorAt(u, S.tripped.has(u) ? C_OFF : unitOnline(S, u, order) ? C_ON : C_IDLE);
    }
    beacons.instanceColor.needsUpdate = true;
    let segments = 0;
    const ribbon = (x0, z0, x1, z1, on) => {
      const w = Math.abs(x1 - x0), d = Math.abs(z1 - z0);
      if (w + d < .1) return;
      const y = on ? .34 : .28; /* a gold run always lies over a grey one */
      lit.makeScale(w + CABLE_W, .3, d + CABLE_W).setPosition((x0 + x1) / 2, y, (z0 + z1) / 2);
      cables.setMatrixAt(segments, lit);
      cables.setColorAt(segments++, on ? cOn : cIdle);
    };
    /* the home yard is paved too, while anything stands in it */
    const rects = order.length < UNITS ? [YARD_RECT] : [];
    pads.forEach((line, site) => {
      const p = S.projects.find(q => q.site === site);
      line.visible = !!p;
      if (!p) { sets.yards.set(site); return; }
      const l = layouts.get(p.id), r = l.rect;
      rects.push(r);
      setRect(line, r, .6);
      sets.yards.set(site, l.yard.x, 0, l.yard.z);
      let any = false;
      for (const u of p.units) {
        const s = l.slots.get(u), on = unitOnline(S, u, order);
        any ||= on;
        ribbon(s.x, s.z, s.x, l.edgeZ, on);
        ribbon(s.x, l.edgeZ, l.yard.x, l.edgeZ, on);
      }
      if (p.units.length) ribbon(l.yard.x, l.edgeZ, l.yard.x, l.yard.z, any);
    });
    cables.count = segments;
    cables.instanceMatrix.needsUpdate = cables.instanceColor.needsUpdate = true;
    layTiles(rects);
    yardLine.visible = order.length < UNITS;
    writeTags();
    if (layout) reframe();
    dirty = shadowDirty = true;
  }

  /* ---- picking: a tap that is not a drag. Boxes narrow it down, then the real geometry decides, so that
     the air above a tall package never takes a tap from the unit seen through it ---- */
  const ray = new Raycaster(), ndc = new Vector2(), box = new Box3(), at = new Vector3(), hit = new Vector3();
  const probe = new Mesh(beaconGeo, new MeshBasicMaterial()), found = [];
  function boxesHit() {
    const out = [];
    for (let u = 0; u < UNITS; u++) {
      const b = beaconAt(u);
      let distance = Infinity;
      box.copy(assets[UNIT_MODELS[units[u].t]].box).translate(at.set(units[u].x, 0, units[u].z));
      if (ray.ray.intersectBox(box, hit)) distance = ray.ray.origin.distanceTo(hit);
      /* a generous box round the lamp */
      box.setFromCenterAndSize(at.set(units[u].x + b.x, b.y, units[u].z + b.z), hit.set(6, 3.5, 9));
      if (ray.ray.intersectBox(box, hit)) distance = Math.min(distance, ray.ray.origin.distanceTo(hit));
      if (distance < Infinity) out.push({u, distance});
    }
    return out.sort((a, b) => a.distance - b.distance);
  }
  /* nearest real hit on any package or lamp, or null */
  function meshHit(candidates) {
    let best = null, distance = Infinity;
    const test = (u, geometry) => {
      probe.geometry = geometry;
      found.length = 0;
      probe.raycast(ray, found);
      for (const f of found) if (f.distance < distance) { distance = f.distance; best = u; }
    };
    for (const c of candidates) {
      if (c.distance > distance) break;
      const un = units[c.u], b = beaconAt(c.u);
      probe.matrixWorld.makeTranslation(un.x + b.x, b.y, un.z + b.z);
      test(c.u, beaconGeo);
      for (const part of assets[UNIT_MODELS[un.t]].parts) {
        probe.matrixWorld.makeTranslation(un.x, 0, un.z).multiply(part.matrix);
        test(c.u, part.geometry);
      }
    }
    return best === null ? null : {u: best, distance};
  }
  /* rings of pixel offsets: the closest ring that finds something decides */
  const SLOP = [[[2, 0], [-2, 0], [0, 2], [0, -2]], [[5, 0], [-5, 0], [0, 5], [0, -5], [4, 4], [-4, 4], [4, -4], [-4, -4]]];
  function unitAt(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    const cast = (x, y) => {
      ndc.set((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1);
      ray.setFromCamera(ndc, camera);
      return boxesHit();
    };
    const boxes = cast(clientX, clientY);
    const exact = meshHit(boxes);
    if (exact) return exact.u;
    /* nothing is drawn exactly here: forgive a near miss of something that is seen */
    for (const ring of SLOP) {
      let near = null;
      for (const [dx, dy] of ring) {
        const h = meshHit(cast(clientX + dx, clientY + dy));
        if (h && (!near || h.distance < near.distance)) near = h;
      }
      if (near) return near.u;
    }
    /* else a box, but only when there is no other unit it could belong to */
    return boxes.length === 1 ? boxes[0].u : null;
  }
  let down = null;
  canvas.addEventListener('pointerdown', e => { down = {x: e.clientX, y: e.clientY}; });
  canvas.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) { down = null; return; }
    down = null;
    const u = unitAt(e.clientX, e.clientY);
    if (u !== null) tripUnit(u);
  });

  /* ---- context loss: the failure copy is not needed, three re-uploads on restore ---- */
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; });
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false;
    environment = createEnvironment(renderer);
    scene.environment = environment.texture;
    metalEnvironment = createMetalEnvironment(renderer);
    materials.setMetalEnvironment(metalEnvironment.texture);
    dirty = shadowDirty = true;
    settle(1500);
  });

  /* ---- frame-rate watch: pixel ratio first, then the _lo models. The median of the gaps decides, so
     that a hitch or two never costs quality, while steady slowness does ---- */
  let lastDraw = 0, drew = false, quietUntil = 0, total = 0, swapping = false, failed = 0;
  const gaps = [];
  function settle(ms) { quietUntil = performance.now() + ms; gaps.length = total = 0; }
  document.addEventListener('visibilitychange', () => { drew = false; settle(1000); });
  function watch(now) {
    const gap = now - lastDraw, continuous = drew;
    lastDraw = now; drew = true;
    /* skips the loading hitch, background tabs and pauses between renders */
    if (forced || swapping || !continuous || document.hidden || now < quietUntil || gap > 3000) return;
    gaps.push(gap); total += gap;
    if (gaps.length < 30 && (total < 2000 || gaps.length < 8)) return;
    const slow = gaps.sort((a, b) => a - b)[gaps.length >> 1] > 34;
    gaps.length = total = 0;
    if (!slow) return;
    if (ratio > 1) { cap = ratio = Math.max(1, ratio - .5); sized = false; settle(500); }
    else if (!low && failed < 2) toLow();
  }
  async function toLow() {
    swapping = true;
    try {
      const next = await source.loadAll(true);
      disposeSets();
      materials.dispose();
      for (const old of Object.values(assets)) { old.parts.forEach(part => part.geometry.dispose()); old.ao?.dispose(); old.wrap?.dispose(); }
      assets = next; low = true;
      sun.shadow.mapSize.set(2048, 2048); sun.shadow.map?.dispose(); sun.shadow.map = null; sun.userData.fit = null;
      makeSets();
      for (let u = 0; u < UNITS; u++) move(u);
      tileKey = null;
      sync(false);
    } catch (e) { failed++; console.info('Low tier unavailable: ' + e.message); }
    swapping = false;
    settle(1500);
  }

  const reachFor = () => camera.position.distanceTo(controls.target) * Math.tan(camera.fov * Math.PI / 360) * Math.max(1, camera.aspect) * 1.25;
  const dir = new Vector3();
  let restFrames = 0;
  function frame(dt) {
    /* another screen or a browser zoom; not every browser says so with a resize */
    if (devicePixelRatio !== dpr) resize();
    let moved = false;
    for (let u = 0; u < UNITS; u++) {
      const un = units[u];
      if (!un.moving) continue;
      const k = rm.matches ? 1 : 1 - Math.exp(-dt * 3.2);
      un.x += (un.tx - un.x) * k; un.z += (un.tz - un.z) * k;
      if (Math.abs(un.tx - un.x) + Math.abs(un.tz - un.z) < .3) { un.x = un.tx; un.z = un.tz; un.moving = false; }
      move(u);
      moved = true;
    }
    if (moved) { dirty = shadowDirty = true; if (S.tripped.size) writeTags(); }
    if (auto) {
      dir.copy(camera.position).sub(controls.target);
      const d = dir.length(), k = rm.matches ? 1 : 1 - Math.exp(-dt * 3);
      const nd = d + (goal.d - d) * k;
      controls.target.lerp(goal.t, k);
      camera.position.copy(controls.target).addScaledVector(dir.normalize(), nd);
      if (Math.abs(goal.d - nd) > .5 || controls.target.distanceTo(goal.t) > .5) dirty = true;
      else {
        /* arrived: land exactly, so that rendering can stop */
        controls.target.copy(goal.t);
        camera.position.copy(goal.t).addScaledVector(dir, goal.d);
        auto = false;
      }
    }
    controls.update();
    if (lost) return;
    if (!dirty) {
      drew = false;
      /* once still, draw one sharper frame */
      if (++restFrames === 12 && drawnRatio !== stillRatio()) { applySize(stillRatio()); render(); }
      return;
    }
    dirty = false; restFrames = 0;
    applySize(ratio);
    render();
    watch(performance.now());
  }
  function render() {
    if (fitShadow(sun, controls.target.x, controls.target.z, reachFor())) shadowDirty = true;
    if (shadowDirty) { renderer.shadowMap.needsUpdate = true; shadowDirty = false; }
    renderer.render(scene, camera);
    placeTags();
  }
  function home() {
    camera.position.set(900, 1100, 1300); controls.target.set(0, 0, 0);
    reframe();
  }

  resize();
  sync(false);
  reframe();
  camera.position.copy(goal.t).add(new Vector3(.5, .62, .72).normalize().multiplyScalar(goal.d));
  controls.target.copy(goal.t);
  /* shaders and textures reach the GPU before the first frame, without blocking where the driver allows */
  await Promise.race([renderer.compileAsync(scene, camera), new Promise(done => setTimeout(done, 4000))]);
  resize();
  new ResizeObserver(() => { resize(); reframe(); }).observe(stage);
  settle(3000);

  return {
    sync, frame, home,
    redraw: () => { dirty = true; },
    /* for tools/check.mjs */
    debug: {
      screenOf(u, h) {
        const r = canvas.getBoundingClientRect(), b = beaconAt(u), p = toStage(h === undefined ? at.set(units[u].x + b.x, b.y, units[u].z + b.z) : at.set(units[u].x, h, units[u].z));
        const x = r.left + p.x, y = r.top + p.y;
        return {x, y, hit: unitAt(x, y), onTop: document.elementFromPoint(x, y) === canvas};
      },
      pick: unitAt,
      /* what tools/check.mjs needs to raycast and measure for itself */
      parts: () => ({camera, units: sets.units.map(set => set.meshes.filter(m => !m.material.isShaderMaterial)), beacons}),
      positions: () => units.map(un => [un.x, un.z]),
      info: () => ({low, moveRatio: ratio, ratio: drawnRatio, distance: camera.position.distanceTo(controls.target), moving: units.some(u => u.moving), calls: renderer.info.render.calls, triangles: renderer.info.render.triangles})
    }
  };
}
