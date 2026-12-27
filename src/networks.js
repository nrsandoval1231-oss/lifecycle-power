// Gas piping and power cable trenches with "build" and "glow" progress driven
// by a per-vertex distance attribute, plus the animated flow particles.
import * as THREE from 'three';
import { STUDIO } from './look.js';
import { GeoBuilder, propMaterial } from './geo.js';
import { Rail } from './sequence.js';

function glowPatch(mat, uniforms, colorExpr) {
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aDist;\nattribute float aAcross;\nvarying float vDist;\nvarying float vAcross;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDist = aDist;\nvAcross = aAcross;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float uBuilt;\nuniform float uLit;\nuniform float uTime;\nuniform float uFlow;\nuniform vec3 uGlow;\nvarying float vDist;\nvarying float vAcross;'
      )
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vDist > uBuilt) discard;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + colorExpr);
  };
  mat.customProgramCacheKey = () => 'glow' + colorExpr.length;
}

function cylinderSeg(ax, az, bx, bz, y, r, d0, dDir) {
  // open cylinder from a to b; aDist runs from d0 at a to d0 + len at b
  const len = Math.hypot(bx - ax, bz - az);
  const g = new THREE.CylinderGeometry(r, r, len, 10, 1, true);
  const pos = g.attributes.position;
  const n = pos.count;
  const dist = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const yy = pos.getY(i) + len / 2;
    dist[i] = d0 + yy * dDir;
  }
  g.setAttribute('aDist', new THREE.BufferAttribute(dist, 1));
  g.setAttribute('aAcross', new THREE.BufferAttribute(new Float32Array(n), 1));
  g.deleteAttribute('uv');
  // orient: cylinder y -> segment direction
  const dir = new THREE.Vector3(bx - ax, 0, bz - az).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  const m = new THREE.Matrix4().compose(new THREE.Vector3((ax + bx) / 2, y, (az + bz) / 2), q, new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(m);
  return g.toNonIndexed();
}

function ribbonSeg(ax, az, bx, bz, w, dA, dB) {
  const dx = bx - ax;
  const dz = bz - az;
  const len = Math.hypot(dx, dz) || 1;
  const nx = (-dz / len) * (w / 2);
  const nz = (dx / len) * (w / 2);
  // extend slightly to cover corners
  const ex = (dx / len) * (w / 2);
  const ez = (dz / len) * (w / 2);
  const p = [
    [ax - ex + nx, az - ez + nz, dA, 1],
    [ax - ex - nx, az - ez - nz, dA, -1],
    [bx + ex + nx, bz + ez + nz, dB, 1],
    [bx + ex - nx, bz + ez - nz, dB, -1],
  ];
  const idx = [0, 2, 1, 1, 2, 3];
  const pos = new Float32Array(18);
  const nor = new Float32Array(18);
  const dist = new Float32Array(6);
  const acr = new Float32Array(6);
  idx.forEach((k, i) => {
    pos[i * 3] = p[k][0];
    pos[i * 3 + 1] = 0;
    pos[i * 3 + 2] = p[k][1];
    nor[i * 3 + 1] = 1;
    dist[i] = p[k][2];
    acr[i] = p[k][3];
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('aDist', new THREE.BufferAttribute(dist, 1));
  g.setAttribute('aAcross', new THREE.BufferAttribute(acr, 1));
  // fix winding so the face points up
  return g;
}

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export class Networks {
  constructor(site) {
    this.site = site;
    this.group = new THREE.Group();
    site.add(this.group);

    this.gasU = { uBuilt: { value: 0 }, uLit: { value: -1 }, uTime: { value: 0 }, uFlow: { value: 0 }, uGlow: { value: new THREE.Color('#ff9a1f') } };
    this.gasMat = new THREE.MeshStandardMaterial({ color: '#d9a92a', roughness: 0.55, metalness: 0.15 });
    glowPatch(
      this.gasMat,
      this.gasU,
      /* glsl */ `{
        float lit = step(vDist, uLit);
        float head = lit * smoothstep(uLit - 90.0, uLit, vDist);
        float pulse = 0.5 + 0.5 * sin(vDist * 0.07 - uTime * 5.0);
        totalEmissiveRadiance += uGlow * (lit * (0.35 + 0.45 * pulse * (0.4 + uFlow)) + head * 2.2);
      }`
    );

    this.cabU = { uBuilt: { value: 0 }, uLit: { value: -1 }, uTime: { value: 0 }, uFlow: { value: 0 }, uGlow: { value: new THREE.Color('#33dcff') } };
    this.cabMat = new THREE.MeshStandardMaterial({ color: STUDIO ? '#8d96a3' : '#5a4836', roughness: STUDIO ? 0.5 : 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    glowPatch(
      this.cabMat,
      this.cabU,
      /* glsl */ `{
        float lit = step(vDist, uLit);
        float core = 1.0 - smoothstep(0.15, 0.55, abs(vAcross));
        float head = lit * smoothstep(uLit - 70.0, uLit, vDist);
        float pulse = 0.55 + 0.45 * sin(vDist * 0.09 - uTime * 7.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.13, 0.11), core);
        totalEmissiveRadiance += uGlow * core * (lit * (0.9 + 0.8 * pulse * (0.3 + uFlow)) + head * 3.0);
      }`
    );

    // flow particles
    this.flowGeo = new THREE.BufferGeometry();
    this.flowMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uScale: { value: 500 } },
      vertexShader: /* glsl */ `
        attribute vec3 aColor; attribute float aSize; uniform float uScale; varying vec3 vC; varying float vS;
        void main(){
          vC = aColor; vS = aSize;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = max(2.0, aSize * uScale / -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vC; varying float vS;
        void main(){
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.05, d);
          float core = smoothstep(0.22, 0.0, d);
          gl_FragColor = vec4(vC * a + vec3(core) * 0.6, a);
        }`,
    });
    this.flowPts = new THREE.Points(this.flowGeo, this.flowMat);
    this.flowPts.frustumCulled = false;
    this.flowPts.renderOrder = 5;
    this.group.add(this.flowPts);
  }

  clear() {
    for (const m of [this.gasMesh, this.cabMesh, this.supportMesh]) {
      if (m) {
        this.group.remove(m);
        m.geometry.dispose();
      }
    }
  }

  build(plan) {
    this.clear();
    const L = plan.layout;
    const W = L.W;
    const hz = L.gas.headerZ;
    const E = L.gas.entry;
    const skW = L.gas.skid.x - 17;
    const skE = L.gas.skid.x + 17;
    const y = 2.2;

    // ------------------------------------------------------------- gas ----
    const gasParts = [];
    const sup = new GeoBuilder();
    const dSup = skW - E.x;
    gasParts.push(cylinderSeg(E.x + 3, hz, skW, hz, 3.2, 0.85, 3, 1));
    const dHead0 = dSup + 34;
    const xMax = Math.max(...L.gas.branches, skE + 10);
    gasParts.push(cylinderSeg(skE, hz, xMax, hz, y, 0.85, dHead0, 1));
    for (let x = skE + 10; x < xMax; x += 22) sup.block(1.6, y - 0.6, 3, x, 0, hz, '#9b968c');

    const zFront = -W / 2;
    const branchD = new Map();
    for (const bx of L.gas.branches) {
      const d0 = dHead0 + (bx - skE);
      branchD.set(bx, d0);
      gasParts.push(cylinderSeg(bx, hz, bx, zFront, y, 0.6, d0, 1));
      for (let z = hz + 14; z > zFront; z -= 24) sup.block(3, y - 0.5, 1.4, bx, 0, z, '#9b968c');
    }
    let maxGasD = dHead0 + (xMax - skE);
    const gasPaths = [];
    const pairPitch = 2 * L.L + 40 + 30;
    for (const s of L.slots) {
      const px0 = s.pair * pairPitch;
      const rearX = s.frontX - s.side * L.L;
      const bx = s.side > 0 ? px0 - 15 : px0 + 2 * L.L + 40 + 15;
      const key = L.gas.branches.reduce((best, b) => (Math.abs(b - bx) < Math.abs(best - bx) ? b : best), L.gas.branches[0]);
      const spec = L.trailers[0];
      const zt = s.z + s.side * spec.z;
      const dStub = branchD.get(key) + Math.abs(zt - hz);
      const endX = rearX - s.side * 0.6;
      gasParts.push(cylinderSeg(key, zt, endX, zt, y, 0.38, dStub, 1));
      maxGasD = Math.max(maxGasD, dStub + Math.abs(endX - key));
      const r = new Rail();
      r.add(E.x + 3, hz).add(skW, hz).add(skE, hz).add(key, hz).add(key, zt).add(endX, zt);
      gasPaths.push(r);
    }
    this.dSup = dSup;
    this.maxGasD = maxGasD + 5;
    const gGeo = mergeGeometries(gasParts, false);
    gasParts.forEach((g) => g.dispose());
    this.gasMesh = new THREE.Mesh(gGeo, this.gasMat);
    this.gasMesh.castShadow = true;
    this.gasMesh.receiveShadow = true;
    this.group.add(this.gasMesh);
    const sg = sup.build();
    if (sg) {
      this.supportMesh = new THREE.Mesh(sg, propMaterial());
      this.supportMesh.receiveShadow = true;
      this.group.add(this.supportMesh);
    }

    // ---------------------------------------------------------- cables ----
    const cz = L.collectorZ;
    const conn = L.load.connect;
    const colX = new Map();
    for (const s of L.slots) {
      const x = s.frontX + s.side * 3;
      const prev = colX.get(s.col);
      colX.set(s.col, { x, zDeep: Math.min(prev ? prev.zDeep : 0, s.z - W / 2) });
    }
    const cols = [...colX.values()];
    const xStart = Math.min(...cols.map((c) => c.x));
    const tail = Math.abs(cz - conn.z);
    const dToLoadTrunk = (x) => conn.x - x + tail;
    let maxD = dToLoadTrunk(xStart);
    for (const c of cols) maxD = Math.max(maxD, dToLoadTrunk(c.x) + (cz - c.zDeep));
    const isl = L.island;
    const dropX = isl.x0 + 9;
    maxD = Math.max(maxD, dToLoadTrunk(dropX) + (cz - 4));
    const V = (d) => maxD - d; // distance from the farthest leaf
    const cabParts = [];
    const w = 3.2;
    cabParts.push(ribbonSeg(xStart, cz, conn.x, cz, w, V(dToLoadTrunk(xStart)), V(dToLoadTrunk(conn.x))));
    cabParts.push(ribbonSeg(conn.x, cz, conn.x, conn.z, w, V(tail), V(0)));
    for (const c of cols) {
      const dj = dToLoadTrunk(c.x);
      cabParts.push(ribbonSeg(c.x, c.zDeep, c.x, cz, w * 0.8, V(dj + (cz - c.zDeep)), V(dj)));
    }
    cabParts.push(ribbonSeg(dropX, 4, dropX, cz, w * 0.8, V(dToLoadTrunk(dropX) + (cz - 4)), V(dToLoadTrunk(dropX))));
    const cGeo = mergeGeometries(cabParts, false);
    cabParts.forEach((g) => g.dispose());
    cGeo.translate(0, 0.07, 0);
    this.cabMesh = new THREE.Mesh(cGeo, this.cabMat);
    this.cabMesh.receiveShadow = true;
    this.group.add(this.cabMesh);
    this.maxCabD = maxD;

    const powerPaths = [];
    for (const s of L.slots) {
      const spec = L.trailers[0];
      const zt = s.z + s.side * spec.z;
      const x = s.frontX + s.side * 3;
      const r = new Rail();
      r.add(s.frontX - s.side * 4, zt).add(x, zt).add(x, cz).add(conn.x, cz).add(conn.x, conn.z);
      powerPaths.push(r);
    }

    // ------------------------------------------------- flow particles ----
    const perPath = Math.max(4, Math.min(16, Math.floor(900 / L.slots.length)));
    const parts = [];
    const gasC = new THREE.Color('#ffd27a');
    const powC = new THREE.Color('#4fe3ff');
    gasPaths.forEach((r, i) => {
      for (let k = 0; k < perPath; k++) parts.push({ r, ph: (k + (i * 0.37) % 1) / perPath, sp: 70, y: y + 1.6, c: gasC, size: 4.2 });
    });
    powerPaths.forEach((r, i) => {
      for (let k = 0; k < perPath; k++) parts.push({ r, ph: (k + (i * 0.61) % 1) / perPath, sp: 110, y: 1.4, c: powC, size: 3.4 });
    });
    this.parts = parts;
    const n = parts.length;
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const size = new Float32Array(n);
    parts.forEach((p, i) => {
      col[i * 3] = p.c.r;
      col[i * 3 + 1] = p.c.g;
      col[i * 3 + 2] = p.c.b;
      size[i] = p.size;
    });
    this.flowGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.flowGeo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    this.flowGeo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    this.nGas = gasPaths.length * perPath;
    this.flowPts.visible = false;
  }

  // t: sequence time, seq: schedule, flow: user toggle, time: wall clock
  update(seq, t, flow, time, viewportH, includePowerParticles = true) {
    const T = seq.T;
    const pb = (a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
    // gas: supply always present; plant piping is built, then lit
    this.gasU.uBuilt.value = this.dSup + 40 + (this.maxGasD - this.dSup) * pb(T.gasBuild[0], T.gasBuild[1]);
    if (t <= 0) this.gasU.uBuilt.value = this.dSup + 36;
    this.gasU.uLit.value = t < T.gas[0] ? -1 : this.maxGasD * pb(T.gas[0], T.gas[1]) * 1.05;
    const cb = pb(T.trench[0], T.trench[1]);
    this.cabU.uBuilt.value = t < T.trench[0] ? -1 : this.maxCabD * Math.min(1, cb * 1.35) + 1;
    this.cabU.uLit.value = t < T.trench[0] + 0.6 ? -1 : this.maxCabD * pb(T.trench[0] + 0.6, T.trench[1]) * 1.02;
    this.gasU.uTime.value = this.cabU.uTime.value = time;
    this.gasU.uFlow.value = this.cabU.uFlow.value = flow ? 1 : 0;

    const gasOn = t >= T.gas[1];
    const powOn = t >= T.load[0];
    const show = flow && gasOn;
    this.flowPts.visible = show;
    if (!show) return;
    this.flowMat.uniforms.uScale.value = viewportH * 0.9;
    const pos = this.flowGeo.attributes.position;
    const arr = pos.array;
    const o = { x: 0, z: 0 };
    for (let i = 0; i < this.parts.length; i++) {
      const p = this.parts[i];
      const isGas = i < this.nGas;
      if (!isGas && (!powOn || !includePowerParticles)) {
        arr[i * 3 + 1] = -1000;
        continue;
      }
      const len = p.r.length;
      const s = (((time * p.sp) / len + p.ph) % 1) * len;
      p.r.at(s, o);
      arr[i * 3] = o.x;
      arr[i * 3 + 1] = p.y;
      arr[i * 3 + 2] = o.z;
    }
    pos.needsUpdate = true;
  }
}
