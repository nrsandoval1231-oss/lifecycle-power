// Static site dressing: gravel pads, laydown markings, gas tap, pipeline
// markers, the customer load, pickup + person for scale, and plan dimensions.
import * as THREE from 'three';
import { GeoBuilder, propMaterial } from './geo.js';
import { gravelTexture } from './world.js';
import { buildLoad } from './models/loads.js';
import { buildPickup, buildPerson } from './models/vehicles.js';
import { buildGasTap, buildMarkerPost } from './models/skids.js';
import { RULES } from './plan.js';
import { STUDIO, ST } from './look.js';

let padTex = null;
let tileTex = null;

// Smooth light-grey tiles with faint seams, for the studio generation pad.
function tileTexture() {
  if (tileTex) return tileTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = ST.tile;
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = 'rgba(80,90,105,0.16)';
  g.fillRect(0, 0, 128, 2);
  g.fillRect(0, 0, 2, 128);
  g.fillStyle = 'rgba(255,255,255,0.5)';
  g.fillRect(0, 2, 128, 1);
  g.fillRect(2, 0, 1, 128);
  tileTex = new THREE.CanvasTexture(c);
  tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping;
  tileTex.colorSpace = THREE.SRGBColorSpace;
  tileTex.anisotropy = 8;
  return tileTex;
}
let padTex2 = null;

export class SiteDecor {
  constructor(world, film = false) {
    this.world = world;
    this.film = film;
    this.group = new THREE.Group();
    world.site.add(this.group);
    this.dimGroup = new THREE.Group();
    this.dimGroup.visible = false;
    world.site.add(this.dimGroup);
    this.pickupGeo = buildPickup();
    this.personGeo = buildPerson();
    this.tapGeo = buildGasTap();
    this.markerGeo = buildMarkerPost();
  }

  clear() {
    for (const g of [this.group, this.dimGroup]) {
      while (g.children.length) {
        const c = g.children.pop();
        if (c.geometry && c.userData.own) c.geometry.dispose();
        if (c.userData.ownMat && c.material) {
          if (c.material.map) c.material.map.dispose();
          c.material.dispose();
        }
        if (c.userData.load) c.traverse((o) => o.geometry && o.geometry.dispose());
      }
    }
  }

  build(plan) {
    this.clear();
    const L = plan.layout;
    if (!padTex) {
      padTex = gravelTexture('#b5ab9a', '#6d655a');
      padTex2 = gravelTexture('#aaa192', '#5f584f');
    }
    const sp = L.sitePad;
    const z1 = L.roadZ - 13;

    // site pad (berm edges from the box sides)
    const sw = sp.x1 - sp.x0;
    const sd = z1 - sp.z0;
    let padMat;
    if (STUDIO) {
      padMat = new THREE.MeshStandardMaterial({ color: ST.plate, roughness: 0.45, envMapIntensity: 0.5 });
    } else {
      const t1 = padTex.clone();
      t1.needsUpdate = true;
      t1.repeat.set(sw / 70, sd / 70);
      padMat = new THREE.MeshStandardMaterial({ map: t1, roughness: 1, color: '#ffffff' });
    }
    const pad = new THREE.Mesh(new THREE.BoxGeometry(sw, 1.6, sd), padMat);
    pad.position.set((sp.x0 + sp.x1) / 2, -0.8, (sp.z0 + z1) / 2);
    pad.receiveShadow = true;
    pad.userData.own = true;
    pad.userData.ownMat = true;
    this.group.add(pad);

    // generation pad (slightly darker, compacted)
    const gp = L.genPad;
    const gw = gp.x1 - gp.x0;
    const gd = gp.z1 - gp.z0;
    let gMat;
    if (STUDIO) {
      gMat = new THREE.MeshStandardMaterial({ map: tileTexture(), roughness: 0.4, envMapIntensity: 0.5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
      gMat.map.repeat.set(gw / 32, gd / 32);
    } else {
      const t2 = padTex2.clone();
      t2.needsUpdate = true;
      t2.repeat.set(gw / 60, gd / 60);
      gMat = new THREE.MeshStandardMaterial({ map: t2, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    }
    const gpad = new THREE.Mesh(new THREE.PlaneGeometry(gw, gd).rotateX(-Math.PI / 2), gMat);
    gpad.position.set((gp.x0 + gp.x1) / 2, 0.02, (gp.z0 + gp.z1) / 2);
    gpad.receiveShadow = true;
    gpad.userData.own = true;
    gpad.userData.ownMat = true;
    this.group.add(gpad);

    if (STUDIO && !this.film) this._buildStuds(L, z1);

    // painted laydown: slot outlines, lane edges, pad corner stakes
    const paint = new GeoBuilder();
    const lw = 0.7;
    const white = STUDIO ? '#9aa3ad' : '#eeeae0';
    const yl = 0.05;
    for (const s of L.slots) {
      const hx = L.L / 2;
      const hz = L.W / 2;
      paint.box(L.L, 0.04, lw, s.x, yl, s.z - hz, white);
      paint.box(L.L, 0.04, lw, s.x, yl, s.z + hz, white);
      paint.box(lw, 0.04, L.W, s.x - hx, yl, s.z, white);
      paint.box(lw, 0.04, L.W, s.x + hx, yl, s.z, white);
    }
    for (const ln of L.lanes) {
      for (let z = ln.z0 + 10; z < ln.z1 - 6; z += 26) paint.box(0.6, 0.04, 12, ln.x, yl, z, '#e8c440');
    }
    // stakes with flagging at the plant area corners
    const pl = L.plant;
    for (const [x, z] of [
      [pl.x0 - 6, pl.z1 + 6],
      [pl.x1 + 6, pl.z1 + 6],
      [pl.x0 - 6, L.apronZ - 4],
      [pl.x1 + 6, L.apronZ - 4],
    ]) {
      paint.cyl(0.18, 4, x, 2, z, '#c9a36a', 'y', 6);
      paint.box(0.05, 0.8, 1.4, x, 3.6, z + 0.7, '#ff5b1f');
    }
    const pm = new THREE.Mesh(paint.build(), propMaterial());
    pm.receiveShadow = true;
    pm.castShadow = true;
    pm.userData.own = true;
    this.group.add(pm);

    // gas tap at the pad edge + pipeline markers heading off-site
    const tap = new THREE.Mesh(this.tapGeo, propMaterial());
    tap.position.set(L.gas.entry.x, 0, L.gas.entry.z);
    tap.castShadow = tap.receiveShadow = true;
    this.group.add(tap);
    const markers = new THREE.InstancedMesh(this.markerGeo, propMaterial(), 8);
    const o = L.offset;
    const m = new THREE.Matrix4();
    for (let i = 0; i < 8; i++) {
      const x = L.gas.entry.x - 60 - i * 160;
      const z = L.gas.entry.z + Math.sin(i * 0.6) * 10;
      const h = this.world.height(x + o.x, z + o.z) - 0.4;
      m.makeTranslation(x, h, z);
      markers.setMatrixAt(i, m);
    }
    markers.castShadow = true;
    this.group.add(markers);

    // customer load
    this.load = buildLoad(plan.cfg.site, { sx: L.load.sx, sz: L.load.sz }, plan.cfg.mw, this.film);
    this.load.group.position.set(L.load.cx, 0, L.load.cz);
    this.load.group.userData.load = true;
    this.group.add(this.load.group);

    // pickup truck + a 6 ft person for scale, near the first lane mouth
    const px = L.plant.x0 + L.L * 0.45;
    const pz = 30;
    const pickup = new THREE.Mesh(this.pickupGeo, propMaterial());
    pickup.position.set(px, 0, pz);
    pickup.rotation.y = 0.18;
    pickup.castShadow = pickup.receiveShadow = true;
    this.group.add(pickup);
    const person = new THREE.Mesh(this.personGeo, propMaterial());
    person.position.set(px + 4, 0, pz + 7);
    person.rotation.y = -0.9;
    person.castShadow = true;
    this.group.add(person);
    const person2 = new THREE.Mesh(this.personGeo, propMaterial());
    person2.position.set(L.island.x0 - 12, 0, 8);
    person2.rotation.y = 2.4;
    person2.castShadow = true;
    this.group.add(person2);

    this._buildDims(plan);
  }

  // Toy-brick studs over the site plate, leaving the generation pad, the load
  // footprint and the front drive smooth. Stud pitch grows on very large sites
  // to keep the instance count (and triangle budget) bounded.
  _buildStuds(L, z1) {
    const sp = L.sitePad;
    const gp = L.genPad;
    const ld = L.load;
    const area = (sp.x1 - sp.x0) * (z1 - sp.z0);
    const pitch = Math.max(8, Math.sqrt(area / 9000));
    const r = pitch * 0.3;
    const h = pitch * 0.12;
    const cs = L.custSub && { x0: L.custSub.x - L.custSub.sx / 2, x1: L.custSub.x + L.custSub.sx / 2, z0: L.custSub.z - L.custSub.sz / 2, z1: L.custSub.z + L.custSub.sz / 2 };
    const inside = (x, z, a, m) => x > a.x0 - m && x < a.x1 + m && z > a.z0 - m && z < a.z1 + m;
    const pts = [];
    for (let x = sp.x0 + pitch / 2; x < sp.x1; x += pitch) {
      for (let z = sp.z0 + pitch / 2; z < z1; z += pitch) {
        if (inside(x, z, gp, r)) continue;
        if (inside(x, z, ld, r + 6)) continue;
        if (cs && inside(x, z, cs, r + 4)) continue;
        if (z > L.collectorZ + 30 - r) continue; // front drive, kept smooth for the rigs
        if (x > gp.x1 - r && x < ld.x0 + r && z > Math.min(ld.connect.z, L.collectorZ) - 14) continue; // cable corridor
        pts.push(x, z);
      }
    }
    const geo = new THREE.CylinderGeometry(r, r, h, 12, 1, false);
    geo.translate(0, h / 2, 0);
    const mat = new THREE.MeshStandardMaterial({ color: ST.stud, roughness: 0.4, envMapIntensity: 0.6 });
    const n = pts.length / 2;
    const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, n));
    const m = new THREE.Matrix4();
    for (let i = 0; i < n; i++) {
      m.makeTranslation(pts[i * 2], 0, pts[i * 2 + 1]);
      mesh.setMatrixAt(i, m);
    }
    mesh.count = n;
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    mesh.userData.own = true;
    mesh.userData.ownMat = true;
    this.group.add(mesh);
  }

  _buildDims(plan) {
    const L = plan.layout;
    const gp = L.genPad;
    const pts = [];
    const seg = (ax, az, bx, bz) => pts.push(ax, 1, az, bx, 1, bz);
    const arrow = (x, z, dx, dz, s = 9) => {
      const nx = -dz;
      const nz = dx;
      seg(x, z, x - dx * s + nx * s * 0.45, z - dz * s + nz * s * 0.45);
      seg(x, z, x - dx * s - nx * s * 0.45, z - dz * s - nz * s * 0.45);
    };
    const dimH = (x0, x1, z, ext0, s) => {
      seg(x0, z, x1, z);
      arrow(x1, z, 1, 0, s);
      arrow(x0, z, -1, 0, s);
      seg(x0, ext0, x0, z + Math.sign(z - ext0) * 6);
      seg(x1, ext0, x1, z + Math.sign(z - ext0) * 6);
    };
    const dimV = (z0, z1, x, ext0, s) => {
      seg(x, z0, x, z1);
      arrow(x, z1, 0, 1, s);
      arrow(x, z0, 0, -1, s);
      seg(ext0, z0, x + Math.sign(x - ext0) * 6, z0);
      seg(ext0, z1, x + Math.sign(x - ext0) * 6, z1);
    };
    const span = Math.max(gp.x1 - gp.x0, gp.z1 - gp.z0);
    const a = Math.max(6, span / 70);
    const zd = gp.z0 - 40;
    const xd = gp.x0 - 55;
    dimH(gp.x0, gp.x1, zd, gp.z0, a);
    dimV(gp.z0, gp.z1, xd, gp.x0, a);
    // pad outline
    seg(gp.x0, gp.z0, gp.x1, gp.z0);
    seg(gp.x1, gp.z0, gp.x1, gp.z1);
    seg(gp.x1, gp.z1, gp.x0, gp.z1);
    seg(gp.x0, gp.z1, gp.x0, gp.z0);

    this.dimLabelsList = [
      { text: `Pad length ${Math.round(gp.x1 - gp.x0).toLocaleString()} ft`, pos: new THREE.Vector3((gp.x0 + gp.x1) / 2, 1, zd), cls: 'dim major' },
      { text: `Pad width ${Math.round(gp.z1 - gp.z0).toLocaleString()} ft`, pos: new THREE.Vector3(xd, 1, (gp.z0 + gp.z1) / 2), cls: 'dim major vertical' },
    ];

    // small dims: unit spacing and fire lane
    const s0 = L.slots[0];
    const below = L.slots.find((s) => s.col === s0.col && s.row === s0.row + 1);
    const sa = Math.max(3, a * 0.5);
    if (below) {
      const x = s0.x - (s0.side * L.L) / 4;
      const za = s0.z - L.W / 2;
      const zb = below.z + L.W / 2;
      seg(x, za, x, zb);
      arrow(x, zb, 0, 1, sa);
      arrow(x, za, 0, -1, sa);
      this.dimLabelsList.push({ text: `${RULES.spacing} ft`, pos: new THREE.Vector3(x, 1, (za + zb) / 2), cls: 'dim' });
    }
    const right = L.slots.find((s) => s.row === s0.row && s.pair === s0.pair && s.side === -1);
    {
      const ln = L.lanes[0];
      const z = (right ? s0.z : s0.z) + L.W / 2 + 6;
      const xa = ln.x - RULES.lane / 2;
      const xb = ln.x + RULES.lane / 2;
      seg(xa, z, xb, z);
      arrow(xb, z, 1, 0, sa);
      arrow(xa, z, -1, 0, sa);
      this.dimLabelsList.push({ text: `${RULES.lane} ft fire lane`, pos: new THREE.Vector3(ln.x, 1, z + 9), cls: 'dim' });
    }
    // unit footprint
    {
      const z = s0.z - L.W / 2 - 4;
      const xa = s0.x - L.L / 2;
      const xb = s0.x + L.L / 2;
      this.dimLabelsList.push({ text: `${plan.unit.name} ${L.L} × ${L.W} ft`, pos: new THREE.Vector3((xa + xb) / 2, 1, s0.z), cls: 'dim unit' });
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: STUDIO ? '#1d2a36' : '#ffffff', depthTest: false, transparent: true }));
    lines.renderOrder = 20;
    lines.userData.own = true;
    lines.userData.ownMat = true;
    this.dimGroup.add(lines);
  }

  dimLabels() {
    return this.dimLabelsList || [];
  }
}
