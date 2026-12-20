// Environment: renderer, sky, sun, rolling West Texas terrain, road, scrub,
// distant mesas, pump jacks, utility poles and drifting dust.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GeoBuilder, propMaterial } from './geo.js';
import { STUDIO, ST } from './look.js';

export const PAD_TOP = 0.4; // world y of the gravel pad surface

// ---------------------------------------------------------------- noise ----
function hash2(x, y) {
  let h = x * 374761393 + y * 668265263;
  h = (h ^ (h >> 13)) * 1274126177;
  h = h ^ (h >> 16);
  return (h & 0xffff) / 0xffff;
}
function vnoise(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi);
  const b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1);
  const d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y) {
  return vnoise(x / 2600, y / 2600) * 1.0 + vnoise(x / 900 + 31, y / 900 + 17) * 0.38 + vnoise(x / 300 + 7, y / 300 + 3) * 0.1;
}

export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// ------------------------------------------------------------------ sky ----
function makeSky(sunDir, studio) {
  const geo = new THREE.SphereGeometry(30000, 48, 24);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uSun: { value: sunDir.clone() },
      uZenith: { value: new THREE.Color(studio ? ST.skyTop : '#3f74b0') },
      uMid: { value: new THREE.Color(studio ? ST.skyMid : '#8fb6d8') },
      uHorizon: { value: new THREE.Color(studio ? ST.horizon : '#efdcc0') },
      uSunCol: { value: new THREE.Color(studio ? '#000000' : '#fff1d0') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSun, uZenith, uMid, uHorizon, uSunCol;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.18, h));
        col = mix(col, uZenith, smoothstep(0.18, 0.75, h));
        col = mix(col, uHorizon * 0.96, smoothstep(0.0, -0.08, h));
        float s = max(dot(d, normalize(uSun)), 0.0);
        col += uSunCol * (pow(s, 900.0) * 3.0 + pow(s, 40.0) * 0.35 + pow(s, 6.0) * 0.12);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  m.renderOrder = -10;
  return m;
}

// --------------------------------------------------------------- gravel ----
export function gravelTexture(base, speck) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, 256, 256);
  const rnd = seeded(7);
  for (let i = 0; i < 9000; i++) {
    const v = rnd();
    const l = 55 + v * 35;
    g.fillStyle = `hsla(${32 + rnd() * 14}, ${8 + rnd() * 12}%, ${l}%, ${0.25 + rnd() * 0.35})`;
    const s = 0.6 + rnd() * 1.6;
    g.fillRect(rnd() * 256, rnd() * 256, s, s);
  }
  for (let i = 0; i < 700; i++) {
    g.fillStyle = speck;
    g.globalAlpha = 0.25;
    g.fillRect(rnd() * 256, rnd() * 256, 1.5, 1.5);
  }
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export class World {
  constructor(canvas) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = STUDIO ? THREE.NeutralToneMapping : THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = STUDIO ? 0.9 : 1.18;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer = renderer;

    const scene = new THREE.Scene();
    this.scene = scene;
    this.fogColor = new THREE.Color(STUDIO ? ST.horizon : '#e4d5bd');
    this.fogDensity = STUDIO ? 0.00022 : 0.00011;
    scene.fog = new THREE.FogExp2(this.fogColor, this.fogDensity);
    scene.background = this.fogColor.clone();

    // Site: low, warm late-afternoon sun from the front-left.
    // Studio: high, white key light for short, soft shadows.
    this.sunDir = STUDIO ? new THREE.Vector3(-0.5, 0.66, 0.56).normalize() : new THREE.Vector3(-0.62, 0.32, 0.6).normalize();
    scene.add(makeSky(this.sunDir, STUDIO));

    if (STUDIO) {
      // Soft studio reflections on the plastic, generated procedurally (no download).
      const pm = new THREE.PMREMGenerator(renderer);
      scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environmentIntensity = 0.32;
      pm.dispose();
    }

    const hemi = STUDIO ? new THREE.HemisphereLight('#eef3ff', '#bfc5d1', 0.75) : new THREE.HemisphereLight('#d4e3f3', '#a08c72', 1.25);
    scene.add(hemi);
    const sun = STUDIO ? new THREE.DirectionalLight('#fff8ee', 3.4) : new THREE.DirectionalLight('#ffe0b8', 2.7);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.8;
    sun.shadow.radius = STUDIO ? 6 : 3;
    if (STUDIO) sun.shadow.blurSamples = 16;
    scene.add(sun);
    scene.add(sun.target);
    this.sun = sun;

    this.site = new THREE.Group(); // everything on the pad lives in here
    this.site.position.y = PAD_TOP;
    scene.add(this.site);

    if (STUDIO) {
      this._buildStudio();
    } else {
      this._buildTerrain();
      this._buildScenery();
      this._buildDust();
    }
  }

  // ------------------------------------------------------- studio set ----
  _buildStudio() {
    // Endless soft white floor that fades into the sky through the fog.
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(16000, 64).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: ST.floor, roughness: 0.32, metalness: 0, envMapIntensity: 0.35 })
    );
    floor.position.y = -0.75;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Road: a smooth grey plate with white dashes.
    this.road = new THREE.Group();
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(16000, 1.2, 28),
      new THREE.MeshStandardMaterial({ color: ST.road, roughness: 0.5, envMapIntensity: 0.4 })
    );
    plate.position.y = -0.45;
    plate.receiveShadow = true;
    this.road.add(plate);
    const lines = new GeoBuilder(true);
    for (let x = -8000; x < 8000; x += 40) lines.box(16, 0.06, 0.9, x, 0.18, 0, '#ffffff');
    const lm = new THREE.Mesh(lines.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }));
    lm.receiveShadow = true;
    this.road.add(lm);
    this.scene.add(this.road);

    // Toy lollipop trees in loose clusters around the site.
    const t = new GeoBuilder(true);
    t.cyl(1.4, 12, 0, 6, 0, '#f2f3f5', 'y', 10);
    t.sphere(1, 0, 20, 0, ST.tree, 18);
    let treeGeo = t.build();
    // squash the crown into a rounded cone-ish blob
    const pos = treeGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (y > 18) {
        const k = y - 20; // -1..1 within the crown
        const w = 9 * (1 - 0.28 * k);
        pos.setX(i, pos.getX(i) * w);
        pos.setZ(i, pos.getZ(i) * w);
        pos.setY(i, 21 + k * 11);
      }
    }
    treeGeo.deleteAttribute('normal');
    treeGeo = mergeVertices(treeGeo, 0.01);
    treeGeo.computeVertexNormals();
    treeGeo.computeBoundingSphere();
    this.trees = new THREE.InstancedMesh(treeGeo, propMaterial(), 46);
    this.trees.castShadow = true;
    this.trees.receiveShadow = true;
    this.trees.count = 0;
    this.scene.add(this.trees);
    this.studio = true;
  }

  _placeStudio(f, roadZ) {
    const rnd = seeded(77);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    const c = new THREE.Color();
    const cols = [ST.tree, ST.treeAlt, '#276b3c'].map((h) => new THREE.Color(h));
    const n = this.trees.instanceMatrix.count;
    let k = 0;
    let guard = 0;
    const w = f.x1 - f.x0;
    // cluster centres: behind the site and off both ends, a few across the road
    const centres = [
      [f.x0 - 140, f.z0 + 60],
      [f.x0 + w * 0.3, f.z0 - 120],
      [f.x0 + w * 0.75, f.z0 - 150],
      [f.x1 + 150, f.z0 + 120],
      [f.x1 + 120, roadZ - 90],
      [f.x0 - 170, roadZ - 110],
    ];
    while (k < n && guard++ < 4000) {
      const ci = centres[Math.floor(rnd() * centres.length)];
      const a = rnd() * Math.PI * 2;
      const r = Math.sqrt(rnd()) * 85;
      const x = ci[0] + Math.cos(a) * r;
      const z = ci[1] + Math.sin(a) * r;
      if (x > f.x0 - 30 && x < f.x1 + 30 && z > f.z0 - 30 && z < f.z1 + 10) continue;
      if (Math.abs(z - roadZ) < 40) continue;
      const sc = 0.5 + rnd() * 0.35;
      s.set(sc, sc * (0.9 + rnd() * 0.3), sc);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6.28);
      p.set(x, -0.75, z);
      m.compose(p, q, s);
      this.trees.setMatrixAt(k, m);
      this.trees.setColorAt(k, c.copy(cols[k % cols.length]).multiplyScalar(0.9 + rnd() * 0.2));
      k++;
    }
    this.trees.count = k;
    this.trees.instanceMatrix.needsUpdate = true;
    if (this.trees.instanceColor) this.trees.instanceColor.needsUpdate = true;
  }

  // Height of the natural ground at world (x, z), before flattening.
  rawHeight(x, z) {
    return (fbm(x + 5000, z + 5000) - 0.55) * 46;
  }

  height(x, z) {
    if (STUDIO) return -0.75;
    const f = this._flat;
    let m = 1;
    if (f) {
      const dx = Math.max(f.x0 - x, 0, x - f.x1);
      const dz = Math.max(f.z0 - z, 0, z - f.z1);
      m = Math.min(m, smooth(0, 320, Math.hypot(dx, dz)));
      m = Math.min(m, smooth(45, 260, Math.abs(z - f.roadZ)));
    }
    return -0.7 + (this.rawHeight(x, z) + 0.7) * m;
  }

  _buildTerrain() {
    const size = 18000;
    const seg = 260;
    const geo = new THREE.PlaneGeometry(size, size, seg, seg);
    geo.rotateX(-Math.PI / 2);
    geo.deleteAttribute('uv');
    const col = new Float32Array(geo.attributes.position.count * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0 });
    this.terrain = new THREE.Mesh(geo, mat);
    this.terrain.receiveShadow = true;
    this.scene.add(this.terrain);
  }

  _updateTerrain() {
    const geo = this.terrain.geometry;
    const pos = geo.attributes.position;
    const col = geo.attributes.color;
    const c1 = new THREE.Color('#b9a588');
    const c2 = new THREE.Color('#a99272');
    const c3 = new THREE.Color('#99977a');
    const c4 = new THREE.Color('#c9b697');
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const h = this.height(x, z);
      pos.setY(i, h);
      const n1 = vnoise(x / 420 + 11, z / 420 + 5);
      const n2 = vnoise(x / 130 + 3, z / 130 + 9);
      tmp.copy(c1).lerp(c2, n1);
      tmp.lerp(c3, smooth(0.55, 0.85, n2) * 0.6);
      tmp.lerp(c4, smooth(0.0, 25, h) * 0.35);
      col.setXYZ(i, tmp.r, tmp.g, tmp.b);
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  }

  _buildScenery() {
    // Road (world z set per site in updateSite)
    this.road = new THREE.Group();
    const asphalt = new THREE.Mesh(
      new THREE.PlaneGeometry(16000, 26).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: '#4a4a4c', roughness: 0.92 })
    );
    asphalt.receiveShadow = true;
    asphalt.position.y = 0.15;
    this.road.add(asphalt);
    const shoulder = new THREE.Mesh(
      new THREE.PlaneGeometry(16000, 40).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: '#b9a385', roughness: 1 })
    );
    shoulder.position.y = 0.05;
    shoulder.receiveShadow = true;
    this.road.add(shoulder);
    const lines = new GeoBuilder();
    for (let x = -8000; x < 8000; x += 40) lines.box(14, 0.05, 0.5, x, 0.2, 0, '#e6c34a');
    lines.box(16000, 0.05, 0.4, 0, 0.2, 12.2, '#ecebe4');
    lines.box(16000, 0.05, 0.4, 0, 0.2, -12.2, '#ecebe4');
    const lm = new THREE.Mesh(lines.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }));
    lm.receiveShadow = true;
    this.road.add(lm);
    this.scene.add(this.road);

    // Utility poles along the far side of the road
    const pole = new GeoBuilder();
    pole.cyl(0.55, 38, 0, 19, 0, '#6f5a44', 'y', 8, 0.45);
    pole.box(0.5, 0.6, 9, 0, 35.5, 0, '#6f5a44');
    for (const z of [-4, 0, 4]) pole.cyl(0.25, 0.9, 0, 36.2, z, '#cfd3d6', 'y', 6);
    this.poles = new THREE.InstancedMesh(pole.build(), propMaterial(), 70);
    this.poles.castShadow = true;
    this.scene.add(this.poles);
    this.wires = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#3b3632', transparent: true, opacity: 0.55 }));
    this.scene.add(this.wires);

    // Scrub brush
    const bush = new THREE.IcosahedronGeometry(1, 0);
    this.scrub = new THREE.InstancedMesh(bush, new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), 2600);
    this.scrub.castShadow = false;
    this.scrub.receiveShadow = false;
    this.scene.add(this.scrub);

    // Distant mesas on the horizon
    const mesa = new GeoBuilder();
    const rnd = seeded(42);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + rnd() * 0.4;
      const r = 11000 + rnd() * 4500;
      const w = 900 + rnd() * 1500;
      const h = 70 + rnd() * 170;
      mesa.cyl(w, h, Math.cos(a) * r, h / 2 - 20, Math.sin(a) * r, rnd() > 0.5 ? '#b09072' : '#a2876b', 'y', 9, w * (0.8 + rnd() * 0.12));
    }
    const mm = new THREE.Mesh(mesa.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }));
    this.scene.add(mm);

    // Pump jacks (animated walking beams)
    this.pumpjacks = [];
    const base = new GeoBuilder();
    base.block(26, 1.2, 8, 0, 0, 0, '#8a8a83');
    base.box(0.8, 15, 0.8, 0, 7.5, 2.6, '#38506a', [0.18, 0, 0]);
    base.box(0.8, 15, 0.8, 0, 7.5, -2.6, '#38506a', [-0.18, 0, 0]);
    base.box(0.8, 14, 0.8, -3, 7, 0, '#38506a', [0, 0, -0.2]);
    base.block(6, 4, 5, -9, 1.2, 0, '#5a5f63');
    base.cyl(0.4, 14, 11, 7, 0, '#9aa1a6', 'y', 8);
    const beam = new GeoBuilder();
    beam.box(24, 1.4, 1.2, 1, 0, 0, '#38506a');
    beam.box(2.2, 6, 2.0, 13, -2, 0, '#38506a');
    beam.box(3, 3, 3, -11, -1.5, 0, '#5a5f63');
    const baseGeo = base.build();
    const beamGeo = beam.build();
    for (let i = 0; i < 4; i++) {
      const grp = new THREE.Group();
      const bm = new THREE.Mesh(baseGeo, propMaterial());
      bm.castShadow = true;
      const be = new THREE.Mesh(beamGeo, propMaterial());
      be.castShadow = true;
      be.position.set(0, 15, 0);
      grp.add(bm, be);
      grp.userData = { beam: be, phase: i * 1.7 };
      this.scene.add(grp);
      this.pumpjacks.push(grp);
    }
  }

  _buildDust() {
    const n = 420;
    const geo = new THREE.BufferGeometry();
    const p = new Float32Array(n * 3);
    const seed = new Float32Array(n);
    const rnd = seeded(99);
    for (let i = 0; i < n; i++) {
      p[i * 3] = (rnd() - 0.5) * 2;
      p[i * 3 + 1] = rnd();
      p[i * 3 + 2] = (rnd() - 0.5) * 2;
      seed[i] = rnd();
    }
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    this.motesMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uTime: { value: 0 }, uR: { value: 600 }, uScale: { value: 400 } },
      vertexShader: /* glsl */ `
        attribute float aSeed; uniform float uTime, uR, uScale; varying float vA;
        void main(){
          vec3 p = position;
          float t = uTime * (0.02 + aSeed * 0.03);
          p.x = fract(p.x * 0.5 + 0.5 + t) * 2.0 - 1.0;
          p.z += sin(uTime * 0.2 + aSeed * 30.0) * 0.05;
          vec3 w = vec3(p.x * uR, 3.0 + p.y * 60.0 + sin(uTime * 0.5 + aSeed * 9.0) * 2.0, p.z * uR);
          vec4 mv = modelViewMatrix * vec4(w, 1.0);
          gl_PointSize = uScale * (0.8 + aSeed * 1.4) / -mv.z;
          vA = 0.16 * smoothstep(1.0, 0.7, abs(p.x)) * smoothstep(1.0, 0.7, abs(p.z));
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying float vA;
        void main(){
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d) * vA;
          gl_FragColor = vec4(1.0, 0.92, 0.78, a);
        }`,
    });
    this.motes = new THREE.Points(geo, this.motesMat);
    this.motes.frustumCulled = false;
    this.scene.add(this.motes);
  }

  // Re-fit terrain flattening, scenery placement and shadows to a new plan.
  updateSite(plan) {
    const L = plan.layout;
    const o = L.offset;
    this.site.position.x = o.x;
    this.site.position.z = o.z;
    const sp = L.sitePad;
    const roadZ = L.roadZ + o.z;
    this._flat = { x0: sp.x0 + o.x - 30, x1: sp.x1 + o.x + 30, z0: sp.z0 + o.z - 30, z1: roadZ, roadZ };
    if (STUDIO) {
      this.road.position.set(0, 0, roadZ);
      this._placeStudio(this._flat, roadZ);
      this._fitShadow(L, sp, o, roadZ);
      return;
    }
    this._updateTerrain();
    this.road.position.set(0, -0.15, roadZ);

    // poles
    const m = new THREE.Matrix4();
    const pts = [];
    for (let i = 0; i < this.poles.count; i++) {
      const x = -6000 + i * 175;
      const z = roadZ + 38;
      m.makeTranslation(x, this.height(x, z), z);
      this.poles.setMatrixAt(i, m);
      if (i > 0) {
        const px = x - 175;
        for (const dz of [-4, 0, 4]) {
          pts.push(px, this.height(px, z) + 36.6, z + dz, x, this.height(x, z) + 36.6, z + dz);
        }
      }
    }
    this.poles.instanceMatrix.needsUpdate = true;
    this.wires.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));

    // scrub
    const rnd = seeded(1234);
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    const e = new THREE.Euler();
    const c = new THREE.Color();
    const cols = ['#7b7a4c', '#8a8656', '#6c6b45', '#9a9161', '#7d6f4b'].map((h) => new THREE.Color(h));
    const f = this._flat;
    let k = 0;
    let guard = 0;
    while (k < this.scrub.count && guard++ < 20000) {
      const a = rnd() * Math.PI * 2;
      const r = 60 + Math.pow(rnd(), 0.7) * 5200;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (x > f.x0 - 25 && x < f.x1 + 25 && z > f.z0 - 25 && z < f.z1 + 25) continue;
      if (Math.abs(z - roadZ) < 34) continue;
      const sz = 1.6 + rnd() * rnd() * 5.5;
      s.set(sz * (0.9 + rnd() * 0.5), sz * (0.55 + rnd() * 0.3), sz * (0.9 + rnd() * 0.5));
      e.set(0, rnd() * 6.28, 0);
      q.setFromEuler(e);
      p.set(x, this.height(x, z) + s.y * 0.45, z);
      m.compose(p, q, s);
      this.scrub.setMatrixAt(k, m);
      c.copy(cols[Math.floor(rnd() * cols.length)]).multiplyScalar(0.9 + rnd() * 0.25);
      this.scrub.setColorAt(k, c);
      k++;
    }
    this.scrub.count = k;
    this.scrub.instanceMatrix.needsUpdate = true;
    if (this.scrub.instanceColor) this.scrub.instanceColor.needsUpdate = true;

    // pump jacks, out beyond the pad
    const spots = [
      [f.x0 - 650, f.z0 - 520, 0.4],
      [f.x1 + 900, f.z0 - 300, 2.2],
      [f.x0 - 1400, roadZ - 1500, 1.2],
      [f.x1 + 500, roadZ + 900, -0.6],
    ];
    this.pumpjacks.forEach((pj, i) => {
      const [x, z, ry] = spots[i];
      pj.position.set(x, this.height(x, z), z);
      pj.rotation.y = ry;
    });

    this._fitShadow(L, sp, o, roadZ);
    this.motesMat.uniforms.uR.value = Math.max(400, this.shadowR * 1.1);
  }

  // shadows: fit the sun's frustum to the site
  _fitShadow(L, sp, o, roadZ) {
    const cx = 0;
    const cz = 0;
    const r = Math.hypot(sp.x1 - sp.x0, roadZ + 20 - (sp.z0 + o.z)) / 2 + 60;
    this.shadowR = r;
    const sh = this.sun.shadow.camera;
    sh.left = -r;
    sh.right = r;
    sh.top = r;
    sh.bottom = -r;
    sh.near = 10;
    sh.far = 8000;
    sh.updateProjectionMatrix();
    this.sun.target.position.set(cx, 0, cz);
    this.sun.position.copy(this.sunDir).multiplyScalar(3500);
    this.sun.shadow.needsUpdate = true;
  }

  // The plan view looks straight down from far away: no haze there.
  setTopView(on) {
    this.scene.fog.density = on ? 0 : this.fogDensity;
  }

  update(time) {
    if (STUDIO) return;
    this.motesMat.uniforms.uTime.value = time;
    for (const pj of this.pumpjacks) pj.userData.beam.rotation.z = Math.sin(time * 1.3 + pj.userData.phase) * 0.28;
  }
}
