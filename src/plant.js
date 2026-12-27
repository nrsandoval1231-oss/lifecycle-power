// The generating fleet: every repeated part is an InstancedMesh, so 3 or 100
// units cost the same number of draw calls. apply(t) poses everything for any
// point on the timeline.
import * as THREE from 'three';
import { propMaterial, lookColor } from './geo.js';
import { wrapMaterial } from './models/livery.js';
import { buildUnitModel } from './models/unitModel.js';
import { buildTractor } from './models/vehicles.js';
import { buildTransformer, buildSwitchgear, buildGasSkid, buildBess, buildControlHouse, buildBlackStart, buildCustomerSub } from './models/skids.js';
import { jobState, newJobOut, prog, ease } from './sequence.js';

const HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
const _m = new THREE.Matrix4();
const _a = new THREE.Matrix4();
const _b = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _one = new THREE.Vector3(1, 1, 1);
const _y = new THREE.Vector3(0, 1, 0);
const _s = new THREE.Vector3();
const _c = new THREE.Color();
const C_OFF = new THREE.Color('#3a3a3a');
const C_AMBER = new THREE.Color('#ffae2a');
const C_GREEN = new THREE.Color('#3dff8a');

const modelCache = new Map();
let tractorGeo = null;
const skidGeo = {};
const SKID_R = { switchgear: 22, control: 22, blackstart: 20, custSub: 36, bess: 14 };

function shimmerMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying float vSeed; varying vec3 vN; varying vec3 vV;
      uniform float uTime;
      void main(){
        vUv = uv;
        vSeed = float(gl_InstanceID) * 1.618;
        vec3 p = position;
        float w = sin(p.y * 9.0 - uTime * 7.0 + vSeed) * 0.08 + sin(p.y * 17.0 - uTime * 11.0 + vSeed * 2.0) * 0.04;
        p.x += w * (0.3 + p.y);
        p.z += w * 0.7 * (0.3 + p.y);
        p.xz *= 1.0 + p.y * 0.9;
        vec4 wp = modelMatrix * instanceMatrix * vec4(p, 1.0);
        vN = normalize(mat3(modelMatrix * instanceMatrix) * normal);
        vV = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; varying float vSeed; varying vec3 vN; varying vec3 vV;
      uniform float uTime;
      void main(){
        float y = vUv.y;
        float bands = 0.5 + 0.5 * sin(y * 40.0 - uTime * 9.0 + vUv.x * 18.0 + vSeed);
        bands *= 0.5 + 0.5 * sin(y * 13.0 - uTime * 4.0 + vUv.x * 6.28 * 3.0);
        float edge = pow(1.0 - abs(dot(vN, vV)), 1.2);
        float a = (1.0 - y) * (1.0 - y) * smoothstep(0.0, 0.08, y) * (0.14 + 0.34 * bands) * (0.4 + edge);
        gl_FragColor = vec4(vec3(1.0, 0.93, 0.82) * a, a);
      }`,
  });
}

export class Plant {
  constructor(site) {
    this.site = site;
    this.group = new THREE.Group();
    site.add(this.group);
    this.meshes = [];
    this.jobOut = newJobOut();
    this.dust = [];
    this.shimmerMat = shimmerMaterial();
  }

  _inst(geo, mat, count, shadow = true) {
    const m = new THREE.InstancedMesh(geo, mat, Math.max(1, count));
    m.frustumCulled = false;
    m.castShadow = shadow;
    m.receiveShadow = shadow;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < m.count; i++) m.setMatrixAt(i, HIDE);
    this.group.add(m);
    this.meshes.push(m);
    return m;
  }

  clear() {
    for (const m of this.meshes) {
      this.group.remove(m);
      m.dispose();
    }
    this.meshes = [];
  }

  build(plan, seq) {
    this.clear();
    this.plan = plan;
    this.seq = seq;
    const n = plan.count;
    let model = modelCache.get(plan.unit.id);
    if (!model) {
      model = buildUnitModel(plan.unit);
      modelCache.set(plan.unit.id, model);
    }
    this.model = model;
    const mat = propMaterial();
    // trailers[ti].comps[ci].mesh
    // each component, plus its livery panels (same pose) where it has them
    this.parts = model.trailers.map((tr) =>
      tr.comps.flatMap((c) => {
        const list = [{ c, mesh: this._inst(c.geo, mat, n) }];
        if (c.wrap) list.push({ c, mesh: this._inst(c.wrap, wrapMaterial(), n) });
        return list;
      })
    );
    const main = model.trailers[0];
    this.stackComp = main.comps.find((c) => c.name === 'stack');
    this.cabComp = main.comps.find((c) => c.name === 'cab');
    this.beaconLocal = new THREE.Vector3(...main.beacon);

    if (!tractorGeo) tractorGeo = buildTractor();
    const nj = seq.jobs.length;
    this.tractorPaint = this._inst(tractorGeo.paint, mat, nj);
    this.tractorRest = this._inst(tractorGeo.rest, mat, nj);
    seq.jobs.forEach((j, i) => this.tractorPaint.setColorAt(i, _c.copy(lookColor(j.color))));
    this.tractorPaint.instanceColor.needsUpdate = true;

    this.beacons = this._inst(new THREE.SphereGeometry(0.55, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' }), n, false);
    for (let i = 0; i < n; i++) this.beacons.setColorAt(i, C_OFF);

    const sg = new THREE.CylinderGeometry(1, 1, 1, 16, 10, true);
    sg.translate(0, 0.5, 0);
    this.shimmer = this._inst(sg, this.shimmerMat, n, false);
    this.shimmer.renderOrder = 4;

    if (!skidGeo.transformer) {
      skidGeo.transformer = buildTransformer();
      skidGeo.switchgear = buildSwitchgear();
      skidGeo.gasSkid = buildGasSkid();
      skidGeo.bess = buildBess();
      skidGeo.control = buildControlHouse();
      skidGeo.blackstart = buildBlackStart();
      skidGeo.custSub = buildCustomerSub();
    }
    this.skidMeshes = {};
    const counts = {};
    seq.skids.forEach((s) => (counts[s.type] = (counts[s.type] || 0) + 1));
    for (const type of Object.keys(counts)) this.skidMeshes[type] = this._inst(skidGeo[type], mat, counts[type]);

    this.unitBase = plan.layout.slots.map((sl) => new THREE.Matrix4().compose(new THREE.Vector3(sl.x, 0, sl.z), new THREE.Quaternion().setFromAxisAngle(_y, sl.yaw), _one));
    this.explode = new Float32Array(n);
    this.t = -1;
  }

  // Compose local animation for a component.
  _compMatrix(comp, st, e, out) {
    out.identity();
    const ex = comp.explode;
    if (e > 0) out.makeTranslation(ex[0] * e, ex[1] * e + 3 * e, ex[2] * e);
    if (comp.anim === 'gear') {
      _a.makeTranslation(0, st.gear * 1.9, 0);
      out.multiply(_a);
    } else if (comp.anim === 'inlet') {
      _a.makeTranslation(0, -(1 - st.raiseInlet) * comp.rise, 0);
      out.multiply(_a);
    } else if (comp.anim === 'stack') {
      const ang = (1 - st.raiseStack) * (Math.PI / 2);
      if (ang > 1e-4) {
        const [px, py] = comp.pivot;
        _a.makeTranslation(px, py, 0);
        out.multiply(_a);
        _a.makeRotationZ(ang);
        out.multiply(_a);
        _a.makeTranslation(-px, -py, 0);
        out.multiply(_a);
      }
    }
    return out;
  }

  // skidT lets the balance of plant follow its own clock (the film runs it
  // state independently from the installed skids).
  apply(t, time, skidT = t, filmPose) {
    const plan = this.plan;
    const seq = this.seq;
    this.shimmerMat.uniforms.uTime.value = time;
    this.dust.length = 0;
    const st = this.jobOut;
    const jobs = seq.jobs;
    for (let ji = 0; ji < jobs.length; ji++) {
      const j = jobs[ji];
      if (filmPose) filmPose.job(j, st);
      else jobState(j, t, st);
      const parts = this.parts[j.ti];
      const u = j.unit;
      if (!st.visible) {
        for (const p of parts) p.mesh.setMatrixAt(u, HIDE);
        if (j.ti === 0) {
          this.beacons.setMatrixAt(u, HIDE);
          this.shimmer.setMatrixAt(u, HIDE);
        }
      } else {
        const tr = st.trailer;
        _q.setFromAxisAngle(_y, tr.yaw);
        _v.set(tr.x, 0, tr.z);
        _b.compose(_v, _q, _one);
        const e = this.explode[u];
        for (const p of parts) {
          this._compMatrix(p.c, st, e, _m);
          _a.multiplyMatrices(_b, _m);
          p.mesh.setMatrixAt(u, _a);
        }
        if (j.ti === 0) {
          const ut = seq.unitT[u];
          // beacon on the control cab
          const ex = this.cabComp.explode;
          _m.makeTranslation(this.beaconLocal.x + ex[0] * e, this.beaconLocal.y + ex[1] * e + 3 * e, this.beaconLocal.z + ex[2] * e);
          _a.multiplyMatrices(_b, _m);
          this.beacons.setMatrixAt(u, _a);
          if (t < ut.placed) _c.copy(C_OFF);
          else _c.copy(C_AMBER).lerp(C_GREEN, prog(t, ut.spool, ut.spool + 1));
          if (filmPose) _c.multiplyScalar(filmPose.generation);
          this.beacons.setColorAt(u, _c);
          // heat shimmer above the stack
          const sp = ease.smooth(prog(t, ut.spool, ut.spool + 1.6)) * (filmPose?.generation ?? 1);
          if (sp > 0.001 && st.raiseStack > 0.99) {
            const sc = this.stackComp;
            const sx = sc.explode;
            _m.compose(
              _v.set(sc.stackTop[0] + sx[0] * e, sc.stackTop[1] + sx[1] * e + 3 * e, sc.stackTop[2] + sx[2] * e),
              _q.identity(),
              _s.set(sc.stackR * 1.15, 4 + 30 * sp, sc.stackR * 1.15)
            );
            _a.multiplyMatrices(_b, _m);
            this.shimmer.setMatrixAt(u, _a);
          } else this.shimmer.setMatrixAt(u, HIDE);
        }
        if (st.speed > 4) {
          this.dust.push({ x: st.trail.x, z: st.trail.z, dx: st.trail.dx, dz: st.trail.dz, s: Math.min(1, st.speed / 90), k: ji });
        }
      }
      // tractor
      const tc = st.tractor;
      if (tc.visible) {
        _q.setFromAxisAngle(_y, tc.yaw);
        _b.compose(_v.set(tc.x, 0, tc.z), _q, _one);
        this.tractorPaint.setMatrixAt(ji, _b);
        this.tractorRest.setMatrixAt(ji, _b);
      } else {
        this.tractorPaint.setMatrixAt(ji, HIDE);
        this.tractorRest.setMatrixAt(ji, HIDE);
      }
    }

    // skids drop in as if set by crane
    const idx = {};
    for (const s of seq.skids) {
      const mesh = this.skidMeshes[s.type];
      const i = (idx[s.type] = (idx[s.type] ?? -1) + 1);
      if (filmPose?.skidsClear && s.type !== 'custSub') {
        mesh.setMatrixAt(i, HIDE);
        continue;
      }
      // The customer substation stays throughout the utility handoff.
      const ts = s.type === 'custSub' && this.holdSub ? Math.max(skidT, s.t1 + 2) : skidT;
      if (ts < s.t0) {
        mesh.setMatrixAt(i, HIDE);
        continue;
      }
      const p = prog(ts, s.t0, s.t1);
      const y = 110 * Math.pow(1 - p, 3);
      _m.makeTranslation(s.x, y, s.z);
      mesh.setMatrixAt(i, _m);
      if (p > 0.92 && ts < s.t1 + 1.4) this.dust.push({ ring: true, x: s.x, z: s.z, age: ts - s.t1, r: SKID_R[s.type] || 16 });
    }

    for (const m of this.meshes) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    this.t = t;
  }

  // ------------------------------------------------------------ picking ----
  pick(rayLocal, t) {
    const L = this.plan.layout;
    const inv = new THREE.Matrix4();
    const r = new THREE.Ray();
    const box = new THREE.Box3(new THREE.Vector3(-L.L / 2, 0, -L.W / 2), new THREE.Vector3(L.L / 2, 26, L.W / 2));
    let best = -1;
    let bestD = Infinity;
    const hit = new THREE.Vector3();
    for (let u = 0; u < this.plan.count; u++) {
      if (t < this.seq.unitT[u].placed) continue;
      inv.copy(this.unitBase[u]).invert();
      r.copy(rayLocal).applyMatrix4(inv);
      if (r.intersectBox(box, hit)) {
        const d = hit.distanceTo(r.origin);
        if (d < bestD) {
          bestD = d;
          best = u;
        }
      }
    }
    return best;
  }

  unitCenter(u, out) {
    return out.set(0, 8, 0).applyMatrix4(this.unitBase[u]);
  }

  // Exploded-view labels for unit u, in site coordinates.
  labels(u) {
    const out = [];
    const seen = new Set();
    const L = this.plan.layout;
    this.model.trailers.forEach((tr, ti) => {
      const spec = L.trailers[ti];
      const slot = L.slots[u];
      _q.setFromAxisAngle(_y, slot.yaw);
      _b.compose(_v.set(slot.x + slot.side * spec.x, 0, slot.z + slot.side * spec.z), _q, _one);
      for (const c of tr.comps) {
        if (!c.label || seen.has(c.label)) continue;
        seen.add(c.label);
        const e = this.explode[u];
        const p = new THREE.Vector3(...c.anchor);
        p.x += c.explode[0] * e;
        p.y += c.explode[1] * e + 3 * e;
        p.z += c.explode[2] * e;
        p.applyMatrix4(_b);
        out.push({ text: c.label, pos: p });
      }
    });
    return out;
  }
}
