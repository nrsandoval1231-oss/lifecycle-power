// Tiny procedural geometry builder: accumulates primitives with a baked colour
// and transform, then merges them into one vertex-coloured BufferGeometry so a
// whole component costs one draw call (or one InstancedMesh).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { STUDIO } from './look.js';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _c = new THREE.Color();

const _hsl = { h: 0, s: 0, l: 0 };
// Studio look: turn the realistic palette into white plastic. Neutrals, steel
// and earth tones become whites and light greys (dark parts stay a mid grey so
// detail still reads); strongly saturated accents keep their colour.
function studioColor(c) {
  c.getHSL(_hsl, THREE.SRGBColorSpace);
  const accent = _hsl.s > 0.5 && _hsl.l > 0.2 && _hsl.l < 0.85;
  if (accent) {
    c.setHSL(_hsl.h, Math.min(1, _hsl.s * 0.95), 0.12 + _hsl.l * 0.88, THREE.SRGBColorSpace);
  } else {
    const l = 0.4 + 0.58 * Math.pow(_hsl.l, 0.75);
    c.setHSL(0.6, 0.06, l, THREE.SRGBColorSpace);
  }
  return c;
}
// Equipment keeps its real colours in both looks (the fleet is blue-wrapped);
// studioColor is kept for scenery that should read as white plastic.
export function lookColor(color) {
  return new THREE.Color(color);
}
export { studioColor };

const cache = new Map();
function base(key, make) {
  let g = cache.get(key);
  if (!g) {
    g = make();
    g.deleteAttribute('uv');
    if (g.index) g = g.toNonIndexed();
    cache.set(key, g);
  }
  return g;
}

export class GeoBuilder {
  // raw: keep colours exactly as given (skip the studio remap)
  constructor(raw = false) {
    this.parts = [];
    this.raw = raw;
  }

  _add(src, color, pos, rot, scale) {
    const g = src.clone();
    _e.set(rot ? rot[0] : 0, rot ? rot[1] : 0, rot ? rot[2] : 0);
    _q.setFromEuler(_e);
    _s.set(scale ? scale[0] : 1, scale ? scale[1] : 1, scale ? scale[2] : 1);
    _p.set(pos[0], pos[1], pos[2]);
    _m.compose(_p, _q, _s);
    g.applyMatrix4(_m);
    if (color === null && g.attributes.color) {
      this.parts.push(g);
      return this;
    }
    _c.set(color);
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      col[i * 3] = _c.r;
      col[i * 3 + 1] = _c.g;
      col[i * 3 + 2] = _c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.parts.push(g);
    return this;
  }

  // Axis-aligned box: size (sx, sy, sz) centred at (x, y, z).
  box(sx, sy, sz, x, y, z, color, rot) {
    const g = base('box', () => new THREE.BoxGeometry(1, 1, 1));
    return this._add(g, color, [x, y, z], rot, [sx, sy, sz]);
  }

  // Box sitting on y0 (bottom face at y0).
  block(sx, sy, sz, x, y0, z, color, rot) {
    return this.box(sx, sy, sz, x, y0 + sy / 2, z, color, rot);
  }

  // Cylinder; axis 'y' (default), 'x' or 'z'. Centre at (x,y,z).
  cyl(r, h, x, y, z, color, axis = 'y', seg = 16, rTop) {
    const key = 'cyl' + seg + (rTop !== undefined ? 't' + (rTop / r).toFixed(3) : '');
    const g = base(key, () => new THREE.CylinderGeometry(rTop !== undefined ? rTop / r : 1, 1, 1, seg, 1));
    const rot = axis === 'x' ? [0, 0, Math.PI / 2] : axis === 'z' ? [Math.PI / 2, 0, 0] : null;
    return this._add(g, color, [x, y, z], rot, [r, h, r]);
  }

  sphere(r, x, y, z, color, seg = 10) {
    const g = base('sph' + seg, () => new THREE.SphereGeometry(1, seg, Math.max(4, seg >> 1)));
    return this._add(g, color, [x, y, z], null, [r, r, r]);
  }

  // Generic: any geometry, already positioned.
  geom(geometry, color, pos = [0, 0, 0], rot, scale) {
    let g = geometry;
    if (g.attributes.uv) g.deleteAttribute('uv');
    if (g.index) g = g.toNonIndexed();
    return this._add(g, color, pos, rot, scale);
  }

  // Row of louvres / slats on a face: count thin boxes spread along an axis.
  slats(count, along, len, sx, sy, sz, x, y, z, color) {
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0 : (i / (count - 1) - 0.5) * len;
      if (along === 'x') this.box(sx, sy, sz, x + t, y, z, color);
      else if (along === 'y') this.box(sx, sy, sz, x, y + t, z, color);
      else this.box(sx, sy, sz, x, y, z + t, color);
    }
    return this;
  }

  // Toy-brick studs on a rectangular top face at height y (studio look only).
  studs(x0, x1, z0, z1, y, color, pitch = 2.6, r = 0.78) {
    if (!STUDIO) return this;
    const nx = Math.max(1, Math.floor((x1 - x0) / pitch));
    const nz = Math.max(1, Math.floor((z1 - z0) / pitch));
    const px = (x1 - x0) / nx;
    const pz = (z1 - z0) / nz;
    for (let i = 0; i < nx; i++) {
      for (let k = 0; k < nz; k++) this.cyl(Math.min(r, px * 0.32, pz * 0.32), 0.55, x0 + (i + 0.5) * px, y + 0.27, z0 + (k + 0.5) * pz, color, 'y', 10);
    }
    return this;
  }

  get empty() {
    return this.parts.length === 0;
  }

  build() {
    if (!this.parts.length) return null;
    const g = mergeGeometries(this.parts, false);
    this.parts.forEach((p) => p.dispose());
    this.parts = [];
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

// A shared, vertex-coloured standard material for all procedural props.
let _sharedMat = null;
export function propMaterial() {
  if (!_sharedMat) {
    _sharedMat = STUDIO
      ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0, envMapIntensity: 0.55 })
      : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.08 });
  }
  return _sharedMat;
}
