// Camera direction: choreographed Hermite path through keyframes during the
// deploy, a seamless hand-off into a slow orbit, damped user controls, and an
// orthographic plan ("top") view.
import * as THREE from 'three';
import { STUDIO } from './look.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const ORBIT_W = 0.042; // rad/s slow orbit
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

function sph(target, az, el, dist) {
  return new THREE.Vector3(
    target.x + dist * Math.cos(el) * Math.sin(az),
    target.y + dist * Math.sin(el),
    target.z + dist * Math.cos(el) * Math.cos(az)
  );
}

export class Director {
  constructor(world, dom) {
    this.world = world;
    this.dom = dom;
    this.persp = new THREE.PerspectiveCamera(40, 1, 2, 60000);
    this.ortho = new THREE.OrthographicCamera(-100, 100, 100, -100, 1, 20000);
    this.camera = this.persp;
    this.mode = 'free';
    this.top = false;

    const c = new OrbitControls(this.persp, dom);
    c.enableDamping = true;
    c.dampingFactor = 0.07;
    c.maxPolarAngle = 1.42;
    c.minDistance = 25;
    c.screenSpacePanning = false;
    c.rotateSpeed = 0.6;
    c.zoomSpeed = 0.9;
    c.autoRotateSpeed = (ORBIT_W * 60) / (2 * Math.PI);
    c.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
    this.controls = c;

    const t = new OrbitControls(this.ortho, dom);
    t.enableRotate = false;
    t.enableDamping = true;
    t.dampingFactor = 0.12;
    t.screenSpacePanning = true;
    t.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
    t.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN };
    t.enabled = false;
    t.minZoom = 0.4;
    t.maxZoom = 12;
    this.topControls = t;

    this.lastInteract = -1e9;
    this.clock = 0;
    const onStart = () => {
      this.lastInteract = this.clock;
      c.autoRotate = false;
      if (this.mode === 'script' && this.onUserTakeover) this.onUserTakeover();
      if (this.mode !== 'free') this.toFree(false);
      this._focus = null;
    };
    c.addEventListener('start', onStart);
    this.blend = null;
    this._v = new THREE.Vector3();
    this._w = new THREE.Vector3();
  }

  // Viewport and UI insets (px) so the scene centres in the free area.
  resize(w, h, inset = { left: 0, bottom: 0 }) {
    this.w = w;
    this.h = h;
    this.inset = inset;
    this.persp.aspect = w / h;
    const ox = -inset.left / 2;
    const oy = inset.bottom / 2;
    if (ox || oy) this.persp.setViewOffset(w, h, ox, oy, w, h);
    else this.persp.clearViewOffset();
    this.persp.updateProjectionMatrix();
    this._fitOrtho();
    if (this.plan) this._keyframes();
  }

  setPlan(plan, seq) {
    this.plan = plan;
    this.seq = seq;
    const L = plan.layout;
    const o = L.offset;
    const P = (x, z, y = 0) => new THREE.Vector3(x + o.x, y, z + o.z);
    const sp = L.sitePad;
    this.R = Math.hypot(sp.x1 - sp.x0, sp.z1 - sp.z0) / 2;
    // aim a little toward the generation pad so the plant stays clear of the panel
    const gx = (L.genPad.x0 + L.genPad.x1) / 2;
    this.S = P((sp.x0 + sp.x1) / 2 * 0.7 + gx * 0.3, (sp.z0 + sp.z1) / 2);
    this.pts = {
      plant: P((L.plant.x0 + L.plant.x1) / 2, L.plant.z0 / 2, 4),
      island: P((L.island.x0 + L.island.x1) / 2, (L.island.z0 + L.island.z1) / 2, 6),
      load: P(L.load.cx, L.load.cz, 10),
      gas: P(L.gas.skid.x + 20, L.gas.skid.z, 4),
      trench: P((L.island.x1 + L.load.x0) / 2, L.collectorZ, 0),
    };
    const lane0 = L.lanes[L.lanes.length - 1];
    this.pts.mouth = P(lane0.x - 40, 30, 4);
    const c = this.controls;
    c.maxDistance = Math.max(1500, this.R * 4.5);
    this._keyframes();
    this._fitOrtho();
  }

  _fitK() {
    const a = this.persp.aspect || 1.6;
    return a < 1.25 ? Math.min(2.1, 1.25 / a) : 1;
  }

  _keyframes() {
    const seq = this.seq;
    const T = seq.T;
    const R = this.R;
    const k = this._fitK();
    const p = this.pts;
    const S = this.S;
    const D = (d) => d * k;
    const kf = [];
    const add = (t, target, pos) => kf.push({ t, target: target.clone(), pos });
    add(0, S, sph(S, -0.55, STUDIO ? 0.4 : 0.34, D((STUDIO ? 1.6 : 1.9) * R)));
    add(T.haul0 + 1.6, p.mouth, sph(p.mouth, -1.05, 0.2, D(0.5 * R + 160)));
    add(T.haul0 + 5.6, p.plant, sph(p.plant, -0.3, 0.3, D(0.85 * R + 60)));
    add(Math.max(T.haul0 + 8.5, T.H - 2.5), p.plant, sph(p.plant, 0.4, 0.55, D(0.95 * R + 60)));
    add(T.skids[1] + 0.3, p.island, sph(p.island, 0.15, 0.36, D(Math.max(170, 0.42 * R))));
    add(T.trench[1], p.trench, sph(p.trench, 0.75, 0.42, D(Math.max(240, 0.6 * R))));
    add(T.gas[1], p.gas, sph(p.gas, -0.75, 0.34, D(Math.max(190, 0.45 * R))));
    add(T.spool[1], p.plant.clone().setY(22), sph(p.plant, -0.12, 0.2, D(0.62 * R + 80)));
    add(T.load[1] + 0.5, p.load, sph(p.load, -0.45, 0.3, D(Math.max(300, 0.55 * R + 120))));
    const az = 0.3;
    // studio diorama: a little higher and closer, like a tabletop model
    const el = STUDIO ? 0.42 : 0.3;
    const dist = STUDIO ? D(1.42 * R + 90) : D(1.35 * R + 90);
    this.orbit = { az, el, dist, t0: T.end };
    add(T.end, S, sph(S, az, el, dist));
    // tangents (Catmull-Rom in time)
    for (let i = 0; i < kf.length; i++) {
      const a = kf[Math.max(0, i - 1)];
      const b = kf[Math.min(kf.length - 1, i + 1)];
      const dt = b.t - a.t || 1;
      kf[i].mp = b.pos.clone().sub(a.pos).divideScalar(dt);
      kf[i].mt = b.target.clone().sub(a.target).divideScalar(dt);
    }
    kf[0].mp.set(0, 0, 0);
    kf[0].mt.set(0, 0, 0);
    const last = kf[kf.length - 1];
    // velocity of the orbit at its start, so the hand-off is seamless
    const a1 = sph(S, az, el, dist);
    const a2 = sph(S, az - ORBIT_W * 0.01, el, dist);
    last.mp = a2.sub(a1).divideScalar(0.01);
    last.mt.set(0, 0, 0);
    this.kf = kf;
  }

  _hermite(t, outPos, outTarget) {
    const kf = this.kf;
    if (t <= kf[0].t) {
      outPos.copy(kf[0].pos);
      outTarget.copy(kf[0].target);
      return;
    }
    let i = 0;
    while (i < kf.length - 2 && t > kf[i + 1].t) i++;
    const a = kf[i];
    const b = kf[i + 1];
    const h = b.t - a.t;
    const u = Math.min(1, (t - a.t) / h);
    const u2 = u * u;
    const u3 = u2 * u;
    const h00 = 2 * u3 - 3 * u2 + 1;
    const h10 = u3 - 2 * u2 + u;
    const h01 = -2 * u3 + 3 * u2;
    const h11 = u3 - u2;
    outPos.set(0, 0, 0).addScaledVector(a.pos, h00).addScaledVector(a.mp, h10 * h).addScaledVector(b.pos, h01).addScaledVector(b.mp, h11 * h);
    outTarget.set(0, 0, 0).addScaledVector(a.target, h00).addScaledVector(a.mt, h10 * h).addScaledVector(b.target, h01).addScaledVector(b.mt, h11 * h);
  }

  orbitPose(t, outPos, outTarget) {
    const o = this.orbit;
    outTarget.copy(this.S);
    outPos.copy(sph(this.S, o.az - ORBIT_W * (t - o.t0), o.el, o.dist));
  }

  establishing() {
    const kf = this.kf[0];
    this.persp.position.copy(kf.pos);
    this.controls.target.copy(kf.target);
    this.persp.lookAt(kf.target);
    this.controls.update();
  }

  // Begin following the script; blend from wherever the camera is now.
  toScript(t) {
    this.mode = 'script';
    this.controls.enabled = false;
    this.controls.autoRotate = false;
    this.blend = { t0: t, pos: this.persp.position.clone(), target: this.controls.target.clone(), dur: 1.8 };
    this._focus = null;
  }

  toFree(autoRotate) {
    this.mode = 'free';
    this.controls.enabled = !this.top;
    this.controls.autoRotate = !!autoRotate;
    this.blend = null;
  }

  focusOn(pointWorld, radius) {
    // smooth move of the orbit target (and distance) toward a unit
    const cam = this.persp;
    const dir = cam.position.clone().sub(this.controls.target);
    const dist = Math.min(dir.length(), Math.max(120, radius * 3.2));
    this._focus = { target: pointWorld.clone(), dist, t: 0 };
    this.controls.autoRotate = false;
    this.lastInteract = this.clock;
    if (this.mode !== 'free') this.toFree(false);
  }

  setTop(on) {
    this.top = on;
    this.camera = on ? this.ortho : this.persp;
    this.controls.enabled = !on && this.mode === 'free';
    this.topControls.enabled = on;
    if (on) this._fitOrtho(true);
  }

  _fitOrtho(resetView = false) {
    if (!this.plan || !this.w) return;
    const L = this.plan.layout;
    const o = L.offset;
    const gp = L.genPad;
    const sp = L.sitePad;
    // portrait screens frame the plant pad; wider screens show the whole site
    const portrait = this.h > this.w * 1.1;
    const x0 = gp.x0 - 110 + o.x;
    const x1 = (portrait ? gp.x1 + 30 : sp.x1 + 20) + o.x;
    const z0 = (portrait ? gp.z0 - 80 : Math.min(gp.z0 - 80, sp.z0 - 10)) + o.z;
    const z1 = (portrait ? gp.z1 + 30 : L.roadZ + 24) + o.z;
    const inset = this.inset || { left: 0, bottom: 0 };
    const vw = this.w - inset.left;
    const vh = this.h - inset.bottom - 70; // leave room for header
    const bw = x1 - x0;
    const bh = z1 - z0;
    const scale = Math.max(bw / Math.max(vw, 1), bh / Math.max(vh, 1)) * 1.08; // ft per px
    const hw = (this.w * scale) / 2;
    const hh = (this.h * scale) / 2;
    const cam = this.ortho;
    cam.left = -hw;
    cam.right = hw;
    cam.top = hh;
    cam.bottom = -hh;
    const ox = -inset.left / 2;
    const oy = inset.bottom / 2 - 20;
    cam.setViewOffset(this.w, this.h, ox, oy, this.w, this.h);
    cam.updateProjectionMatrix();
    if (resetView || !this._orthoInit) {
      const cx = (x0 + x1) / 2;
      const cz = (z0 + z1) / 2;
      cam.position.set(cx, 5000, cz + 0.01);
      cam.zoom = 1;
      cam.updateProjectionMatrix();
      this.topControls.target.set(cx, 0, cz);
      cam.lookAt(cx, 0, cz);
      this.topControls.update();
      this._orthoInit = true;
    }
  }

  update(t, dt, clock) {
    this.clock = clock;
    if (this.top) {
      this.topControls.update();
      return;
    }
    const cam = this.persp;
    const c = this.controls;
    if (this.mode === 'script') {
      const pos = this._v;
      const tgt = this._w;
      if (t >= this.orbit.t0) {
        // hand over to the controls, which keep orbiting slowly
        this.orbitPose(t, pos, tgt);
        cam.position.copy(pos);
        c.target.copy(tgt);
        this.toFree(true);
        this.lastInteract = clock;
        c.update();
        return;
      }
      this._hermite(t, pos, tgt);
      if (this.blend) {
        const k = smooth((t - this.blend.t0) / this.blend.dur);
        if (k >= 1) this.blend = null;
        else {
          pos.lerpVectors(this.blend.pos, pos, k);
          tgt.lerpVectors(this.blend.target, tgt, k);
        }
      }
      const gh = this.world.height(pos.x, pos.z) + 10;
      if (pos.y < gh) pos.y = gh;
      cam.position.copy(pos);
      c.target.copy(tgt);
      cam.lookAt(tgt);
      return;
    }
    // free mode
    if (this._focus) {
      const f = this._focus;
      f.t = Math.min(1, f.t + dt * 1.6);
      const k = smooth(f.t);
      const dir = cam.position.clone().sub(c.target);
      const curD = dir.length();
      c.target.lerp(f.target, k * 0.25);
      const nd = curD + (f.dist - curD) * k * 0.2;
      cam.position.copy(c.target).addScaledVector(dir.normalize(), nd);
      if (f.t >= 1 && c.target.distanceTo(f.target) < 0.5) this._focus = null;
    }
    if (!c.autoRotate && clock - this.lastInteract > 30 && !this.holdOrbit) c.autoRotate = true;
    c.update(dt);
    // keep the target near the site and the camera above ground
    const R = (this.R || 500) * 1.6;
    c.target.x = Math.max(this.S.x - R, Math.min(this.S.x + R, c.target.x));
    c.target.z = Math.max(this.S.z - R, Math.min(this.S.z + R, c.target.z));
    c.target.y = Math.max(0, Math.min(80, c.target.y));
    const gh = this.world.height(cam.position.x, cam.position.z) + 5;
    if (cam.position.y < gh) cam.position.y = gh;
  }
}
