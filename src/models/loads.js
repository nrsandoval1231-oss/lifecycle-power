// Customer load models. Each is built around its own centre (0,0) on the pad
// and exposes setPower(f) to animate it from dark (0) to fully powered (1).
import * as THREE from 'three';
import { GeoBuilder, propMaterial } from '../geo.js';
import { COL } from './unitModel.js';
import { buildTransformer } from './skids.js';

function lightMats() {
  const cool = new THREE.MeshStandardMaterial({ color: '#25323b', roughness: 0.4, emissive: new THREE.Color('#8ff0ff'), emissiveIntensity: 0 });
  const warm = new THREE.MeshStandardMaterial({ color: '#2c2a26', roughness: 0.4, emissive: new THREE.Color('#ffd79a'), emissiveIntensity: 0 });
  return { cool, warm };
}

function finish(group, parts, mats, statusPos, extra = {}) {
  const solid = parts.solid.build();
  if (solid) {
    const m = new THREE.Mesh(solid, propMaterial());
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  }
  const c = parts.cool.build();
  if (c) group.add(Object.assign(new THREE.Mesh(c, mats.cool), { castShadow: false, receiveShadow: true }));
  const w = parts.warm.build();
  if (w) group.add(Object.assign(new THREE.Mesh(w, mats.warm), { castShadow: false, receiveShadow: true }));

  const beaconMat = new THREE.MeshBasicMaterial({ color: '#5a2420' });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(2.2, 14, 10), beaconMat);
  beacon.position.set(...statusPos);
  group.add(beacon);
  const off = new THREE.Color('#6b2a24');
  const on = new THREE.Color('#38e07b');
  return {
    group,
    statusPos,
    setPower(f, time = 0) {
      const k = f <= 0 ? 0 : f;
      mats.cool.emissiveIntensity = k * (extra.coolK || 1.6);
      mats.warm.emissiveIntensity = k * (extra.warmK || 1.4);
      beaconMat.color.copy(off).lerp(on, k);
      if (k > 0.99) beacon.scale.setScalar(1 + 0.08 * Math.sin(time * 3));
      else beacon.scale.setScalar(1);
      if (extra.onPower) extra.onPower(k, time);
    },
  };
}

function newParts() {
  return { solid: new GeoBuilder(), cool: new GeoBuilder(), warm: new GeoBuilder() };
}

function dataCenter(fp, film) {
  const g = new THREE.Group();
  const p = newParts();
  const { sx, sz } = fp;
  const s = p.solid;
  s.block(sx, 0.6, sz, 0, 0, 0, '#b9b8b1');
  const hx = sx - 34;
  const hz = sz - 30;
  const H = 30;
  const cx = 6;
  s.block(hx, H, hz, cx, 0.6, 0, '#dadee1');
  s.block(hx + 1, 2.2, hz + 1, cx, H + 0.6, 0, '#c7ccd0'); // parapet
  // panel fins
  const nZ = Math.floor(hz / 9);
  for (let i = 0; i <= nZ; i++) {
    const z = -hz / 2 + (i * hz) / nZ;
    s.box(0.8, H - 2, 0.6, cx - hx / 2 - 0.3, H / 2 + 0.6, z, '#c2c7cb');
    s.box(0.8, H - 2, 0.6, cx + hx / 2 + 0.3, H / 2 + 0.6, z, '#c2c7cb');
  }
  // LED band (cool) along all faces, plus loading-dock lights
  p.cool.box(0.3, 1.4, hz - 4, cx - hx / 2 - 0.5, H - 3, 0, '#000');
  p.cool.box(0.3, 1.4, hz - 4, cx + hx / 2 + 0.5, H - 3, 0, '#000');
  p.cool.box(hx - 4, 1.4, 0.3, cx, H - 3, hz / 2 + 0.5, '#000');
  p.cool.box(hx - 4, 1.4, 0.3, cx, H - 3, -hz / 2 - 0.5, '#000');
  // lobby (warm glass) on the road end
  s.block(40, 18, 14, cx - hx / 2 + 26, 0.6, hz / 2 + 7, '#9aa4aa');
  p.warm.box(36, 12, 0.4, cx - hx / 2 + 26, 7.6, hz / 2 + 14.2, '#000');
  p.warm.box(0.4, 12, 10, cx - hx / 2 + 6.2, 7.6, hz / 2 + 7, '#000');
  // rooftop chillers
  const fans = [];
  const rows = Math.max(2, Math.floor((hz - 20) / 18));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < 3; c++) {
      const x = cx - hx / 2 + 18 + c * ((hx - 36) / 2);
      const z = -hz / 2 + 14 + r * ((hz - 28) / Math.max(1, rows - 1));
      s.block(12, 4.5, 8, x, H + 0.6, z, '#b9c0c5');
      s.cyl(2.3, 0.4, x - 3, H + 5.3, z, COL.dark, 'y', 14);
      s.cyl(2.3, 0.4, x + 3, H + 5.3, z, COL.dark, 'y', 14);
      if (film) fans.push([x - 3, H + 5.56, z], [x + 3, H + 5.56, z]);
    }
  }
  // utility yard on the plant side
  for (let i = 0; i < 3; i++) {
    s.block(8, 7, 9, -sx / 2 + 9, 0.6, -24 + i * 22, '#7f8c86');
    s.block(9, 0.4, 10, -sx / 2 + 9, 7.6, -24 + i * 22, '#6e7a74');
  }
  // dock doors on far side
  for (let i = 0; i < 4; i++) p.warm.box(0.3, 9, 9, cx + hx / 2 + 0.5, 5.4, -hz / 2 + 25 + i * 14, '#000');
  // parking stripes
  for (let i = 0; i < 12; i++) s.box(0.5, 0.05, 16, cx - hx / 2 + 60 + i * 9, 0.64, hz / 2 + 16, '#f1f1ea');
  const onPower = film ? addCoolingFans(g, fans) : undefined;
  return finish(g, p, lightMats(), [cx - hx / 2 + 10, H + 6, -hz / 2 + 10], { coolK: 2.2, warmK: 1.6, onPower });
}

function addCoolingFans(group, fans) {
  const blade = new GeoBuilder();
  for (let i = 0; i < 5; i++) {
    const a = (Math.PI * 2 * i) / 5;
    blade.box(1.55, 0.13, 0.32, Math.cos(a) * 0.99, 0, -Math.sin(a) * 0.99, '#9eaeb7', [0, a + 0.14, 0]);
  }
  const rotors = new THREE.InstancedMesh(blade.build(), propMaterial(), fans.length);
  rotors.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(rotors);
  const matrix = new THREE.Matrix4();
  return (power, time) => {
    for (let i = 0; i < fans.length; i++) {
      matrix.makeRotationY(i * 0.63 + power * time * 8).setPosition(...fans[i]);
      rotors.setMatrixAt(i, matrix);
    }
    rotors.instanceMatrix.needsUpdate = true;
  };
}

function fracSpread(fp) {
  const g = new THREE.Group();
  const p = newParts();
  const s = p.solid;
  const { sx, sz } = fp;
  // wellheads with frac trees
  for (let i = 0; i < 4; i++) {
    const x = 95;
    const z = -45 + i * 30;
    s.block(6, 0.6, 6, x, 0, z, '#8a8a84');
    s.cyl(1.0, 12, x, 6.6, z, '#b8312a', 'y', 12);
    for (let k = 0; k < 4; k++) s.cyl(1.6, 1.0, x, 2.5 + k * 3, z, '#8b939a', 'y', 12);
    s.cyl(0.5, 8, x - 4, 9, z, COL.galv, 'x', 8);
  }
  // missile (manifold trailer) along x
  s.block(52, 3.6, 8.5, 10, 0, 0, COL.steel);
  s.cyl(1.0, 50, 10, 5.0, 2, '#b8312a', 'x', 12);
  s.cyl(1.0, 50, 10, 5.0, -2, '#b8312a', 'x', 12);
  s.cyl(0.7, 40, 52, 4.4, 0, COL.galv, 'x', 10);
  // electric frac pumps, two rows facing the missile
  const nPer = 6;
  for (const side of [1, -1]) {
    for (let i = 0; i < nPer; i++) {
      const x = -20 + i * 10.5;
      const z0 = side * 10;
      const zc = z0 + side * 24;
      s.block(8.5, 3.6, 46, x, 0, zc, COL.steel);
      s.block(8, 8.2, 22, x, 3.6, zc + side * 9, '#2d5d8f'); // motor/VFD house
      s.block(7, 5, 10, x, 3.6, zc - side * 10, '#c03a2e'); // pump end
      s.cyl(0.55, 12, x, 5, z0 + side * 6, COL.galv, 'z', 8);
      p.cool.box(0.25, 0.8, 18, x + 4.1, 9.2, zc + side * 9, '#000');
      p.cool.box(0.25, 0.8, 18, x - 4.1, 9.2, zc + side * 9, '#000');
      for (let k = 0; k < 3; k++) for (const sgn of [1, -1]) s.cyl(1.6, 0.8, x + sgn * 3.3, 1.6, zc + side * (18 - k * 4.3), COL.tire, 'x', 10);
    }
  }
  // blender + hydration + data van near plant side
  s.block(40, 10, 9, -95, 0.4, -35, '#d9d6cf');
  s.cyl(3.5, 6, -85, 13, -35, '#c9c6bf', 'y', 16);
  s.block(44, 11, 9, -95, 0.4, -10, '#d9d6cf');
  s.block(30, 11, 9, -95, 0.4, 25, '#e7e9ea');
  p.warm.box(16, 2.4, 0.3, -95, 8.5, 29.7, '#000');
  p.cool.box(0.3, 1.2, 28, -110.3, 9.2, 25, '#000');
  // sand containers stacked
  for (let i = 0; i < 6; i++) for (let k = 0; k < 2; k++) s.block(10, 8.5, 20, -55 + i * 11, k * 8.6, 95, k ? '#3d7f6a' : '#2f6c58');
  // frac tanks along back edge
  for (let i = 0; i < 9; i++) s.block(8.5, 12, 40, -120 + i * 12, 0, -100, '#a1a7ab');
  // power distribution trailer at the plant side
  s.block(44, 12, 9, -122, 0.4, 60, '#cfd4d7');
  p.cool.box(0.3, 1.2, 40, -126.8, 10, 60, '#000');
  return finish(g, p, lightMats(), [-95, 18, 25], { coolK: 2.0 });
}

function compressorStation(fp, mw) {
  const g = new THREE.Group();
  const p = newParts();
  const s = p.solid;
  const n = Math.min(5, Math.max(2, Math.round(mw / 15)));
  const pitch = 200 / n;
  for (let i = 0; i < n; i++) {
    const z = -100 + pitch * (i + 0.5);
    const bx = -10;
    const bl = 70;
    const bw = Math.min(42, pitch - 10);
    s.block(bl, 22, bw, bx, 0, z, '#c9c2b0');
    // ridge roof
    const half = bw / 2;
    const ang = Math.atan(5 / half);
    const slope = Math.hypot(half, 5);
    s.box(bl + 1, 0.6, slope + 0.6, bx, 24.5, z + half / 2, '#8e9a9d', [ang, 0, 0]);
    s.box(bl + 1, 0.6, slope + 0.6, bx, 24.5, z - half / 2, '#8e9a9d', [-ang, 0, 0]);
    s.box(0.4, 5, bw, bx - bl / 2, 24.5, z, '#c9c2b0');
    s.box(0.4, 5, bw, bx + bl / 2, 24.5, z, '#c9c2b0');
    p.warm.box(0.3, 12, 14, bx - bl / 2 - 0.2, 6.2, z, '#000'); // roll-up door lit
    p.warm.box(bl * 0.7, 1.2, 0.3, bx, 18, z + half + 0.2, '#000');
    p.warm.box(bl * 0.7, 1.2, 0.3, bx, 18, z - half - 0.2, '#000');
    // aerial cooler
    s.block(26, 12, Math.min(28, bw), 60, 0, z, '#b9c0c5');
    const nf = 2;
    for (let k = 0; k < nf; k++) s.cyl(5, 0.6, 60, 12.3, z + (k - 0.5) * 12, COL.dark, 'y', 18);
    // scrubbers
    s.cyl(2.5, 18, 35, 9, z + bw / 2 - 5, '#dedfdc', 'y', 14);
    s.sphere(2.5, 35, 18, z + bw / 2 - 5, '#dedfdc', 12);
    s.cyl(0.9, 20, 25, 6, z, COL.yellow, 'x', 10);
  }
  // pipe rack along z
  s.block(10, 0.8, 210, 90, 14, 0, COL.steel);
  for (let i = 0; i < 8; i++) s.block(10, 14, 0.8, 90, 0, -100 + i * 28.5, COL.steel);
  for (let k = 0; k < 4; k++) s.cyl(0.9, 210, 87 + k * 2.2, 15.7, 0, k % 2 ? COL.yellow : '#9aa1a6', 'z', 10);
  // MCC building near plant side
  s.block(40, 13, 22, -105, 0, 70, '#d9dcdc');
  p.cool.box(0.3, 1.2, 18, -125.2, 11, 70, '#000');
  // flare
  s.cyl(1.2, 60, 120, 30, 110, '#9aa1a6', 'y', 10);
  p.warm.cyl(1.6, 2.5, 120, 61, 110, '#000', 'y', 10);
  return finish(g, p, lightMats(), [-105, 19, 70]);
}

function substation(fp, mw) {
  const g = new THREE.Group();
  const p = newParts();
  const s = p.solid;
  const { sx, sz } = fp;
  s.block(sx - 10, 0.4, sz - 10, 0, 0, 0, '#a9a69c');
  // fence
  const fx = sx / 2 - 6;
  const fz = sz / 2 - 6;
  for (let x = -fx; x <= fx + 0.1; x += 20) {
    s.box(0.3, 8, 0.3, x, 4, fz, COL.galvDark);
    s.box(0.3, 8, 0.3, x, 4, -fz, COL.galvDark);
  }
  for (let z = -fz; z <= fz + 0.1; z += 20) {
    s.box(0.3, 8, 0.3, fx, 4, z, COL.galvDark);
    s.box(0.3, 8, 0.3, -fx, 4, z, COL.galvDark);
  }
  s.box(2 * fx, 7, 0.08, 0, 3.9, fz, '#8d959b');
  s.box(2 * fx, 7, 0.08, 0, 3.9, -fz, '#8d959b');
  s.box(0.08, 7, 2 * fz, fx, 3.9, 0, '#8d959b');
  s.box(0.08, 7, 2 * fz, -fx, 3.9, 0, '#8d959b');
  // power transformers
  const nT = Math.min(3, Math.max(1, Math.round(mw / 50) + 1));
  const tGeo = buildTransformer();
  for (let i = 0; i < nT; i++) {
    const z = (i - (nT - 1) / 2) * 55;
    s.geom(tGeo.clone(), null, [-30, 0.4, z], null, [1.3, 1.3, 1.3]);
  }
  // breakers + structures + bus
  for (let r = 0; r < 3; r++) {
    const x = 30 + r * 28;
    for (const z of [-70, 70]) {
      s.box(1.2, 32, 1.2, x, 16, z, COL.galv);
    }
    s.box(1.2, 1.2, 140, x, 32, 0, COL.galv);
    for (let k = 0; k < 3; k++) {
      const z = -40 + k * 40;
      s.cyl(1.6, 8, x, 4.4, z, '#8b939a', 'y', 12);
      s.cyl(0.6, 6, x, 11.4, z, '#6f4a35', 'y', 10);
      p.cool.cyl(0.35, 140, x + 1.2 * (k - 1), 30.6, 0, '#000', 'z', 6);
    }
  }
  // control house
  s.block(36, 12, 22, -80, 0.4, 70, '#d8d6cf');
  p.warm.box(0.3, 3, 20, -98.2, 7, 70, '#000');
  p.cool.box(24, 1.0, 0.3, -80, 10.6, 81.2, '#000');
  return finish(g, p, lightMats(), [-80, 18, 70], { coolK: 1.3 });
}

export function buildLoad(type, fp, mw, film = false) {
  switch (type) {
    case 'frac':
      return fracSpread(fp, mw);
    case 'mid':
      return compressorStation(fp, mw);
    case 'sub':
      return substation(fp, mw);
    default:
      return dataCenter(fp, film);
  }
}
