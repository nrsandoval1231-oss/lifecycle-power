// Life Cycle Power trailer livery: the blue wrap seen on the fleet (navy at
// the control end fading to bright blue, a turbine cut-away graphic, lightning
// and the wordmark). Drawn once into a canvas, so nothing is downloaded.
//
// Side panels get UVs that map their position along the trailer into one
// shared texture, so the graphic runs continuously across separate modules
// and splits cleanly when a unit is exploded.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const W = 2048;
const H = 224;
let _tex = null;
let _mat = null;

function bolt(g, x0, y0, x1, y1, seed, width) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const n = 14;
  g.beginPath();
  g.moveTo(x0, y0);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    g.lineTo(x0 + (x1 - x0) * t + (rnd() - 0.5) * 10, y0 + (y1 - y0) * t + (rnd() - 0.5) * 34);
  }
  g.lineTo(x1, y1);
  g.lineWidth = width;
  g.stroke();
}

function drawWrap() {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');

  // base: bright blue at the rear (u = 0) to navy at the control end (u = 1)
  const bg = g.createLinearGradient(0, 0, W, 0);
  bg.addColorStop(0, '#2a95ea');
  bg.addColorStop(0.5, '#1a6fcf');
  bg.addColorStop(0.72, '#123f93');
  bg.addColorStop(1, '#0b2563');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  // soft light streaks
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    const y = 40 + i * 34;
    const gr = g.createLinearGradient(0, y - 30, 0, y + 30);
    gr.addColorStop(0, 'rgba(90,200,255,0)');
    gr.addColorStop(0.5, 'rgba(90,200,255,0.07)');
    gr.addColorStop(1, 'rgba(90,200,255,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(0, y);
    g.bezierCurveTo(W * 0.3, y - 40, W * 0.55, y + 50, W * 0.8, y - 10);
    g.lineTo(W * 0.8, y + 26);
    g.bezierCurveTo(W * 0.55, y + 80, W * 0.3, y - 6, 0, y + 30);
    g.fill();
  }
  g.globalCompositeOperation = 'source-over';

  // turbine cut-away graphic (generator, compressor, combustor, turbine, exhaust)
  const cy = H * 0.5;
  const metal = (x0, x1) => {
    const m = g.createLinearGradient(0, cy - 70, 0, cy + 70);
    m.addColorStop(0, '#f2f5f8');
    m.addColorStop(0.45, '#b9c3cc');
    m.addColorStop(0.55, '#d7dee4');
    m.addColorStop(1, '#8e9aa5');
    return m;
  };
  g.save();
  g.shadowColor = 'rgba(150,230,255,0.9)';
  g.shadowBlur = 18;
  g.fillStyle = metal();
  g.fillRect(150, cy - 58, 210, 116); // generator housing
  g.fillRect(360, cy - 12, 60, 24); // shaft
  g.beginPath(); // exhaust collector -> turbine -> combustor -> compressor -> bellmouth
  g.moveTo(420, cy - 64);
  g.lineTo(500, cy - 64);
  g.lineTo(540, cy - 40);
  g.lineTo(620, cy - 46);
  g.lineTo(660, cy - 52);
  g.lineTo(700, cy - 34);
  g.lineTo(860, cy - 26);
  g.lineTo(900, cy - 58);
  g.lineTo(930, cy - 58);
  g.lineTo(930, cy + 58);
  g.lineTo(900, cy + 58);
  g.lineTo(860, cy + 26);
  g.lineTo(700, cy + 34);
  g.lineTo(660, cy + 52);
  g.lineTo(620, cy + 46);
  g.lineTo(540, cy + 40);
  g.lineTo(500, cy + 64);
  g.lineTo(420, cy + 64);
  g.closePath();
  g.fill();
  g.restore();
  g.strokeStyle = 'rgba(70,85,100,0.55)';
  g.lineWidth = 2;
  for (let x = 712; x < 860; x += 12) {
    g.beginPath();
    g.moveTo(x, cy - 33 + (x - 700) * 0.05);
    g.lineTo(x, cy + 33 - (x - 700) * 0.05);
    g.stroke();
  }
  for (let x = 170; x < 350; x += 16) {
    g.beginPath();
    g.moveTo(x, cy - 44);
    g.lineTo(x, cy + 44);
    g.stroke();
  }

  // lightning out of the turbine toward the logo
  g.save();
  g.strokeStyle = '#ffffff';
  g.shadowColor = '#6fe2ff';
  g.shadowBlur = 16;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  bolt(g, 940, cy, 1480, cy - 6, 7, 4);
  bolt(g, 960, cy - 10, 1420, cy - 46, 19, 2);
  bolt(g, 980, cy + 8, 1440, cy + 40, 31, 2);
  bolt(g, 1100, cy, 1380, cy + 70, 43, 1.5);
  bolt(g, 1060, cy - 4, 1360, cy - 80, 59, 1.5);
  const glow = g.createRadialGradient(1490, cy, 4, 1490, cy, 70);
  glow.addColorStop(0, 'rgba(255,255,255,0.95)');
  glow.addColorStop(0.3, 'rgba(120,225,255,0.55)');
  glow.addColorStop(1, 'rgba(120,225,255,0)');
  g.fillStyle = glow;
  g.fillRect(1400, cy - 80, 180, 160);
  g.restore();

  // badge: ring with a bolt
  const bx = 1700;
  const by = H * 0.36;
  const r = 42;
  g.strokeStyle = '#ffffff';
  g.fillStyle = '#ffffff';
  g.lineWidth = 7;
  g.beginPath();
  g.arc(bx, by, r, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.moveTo(bx + 8, by - 30);
  g.lineTo(bx - 14, by + 4);
  g.lineTo(bx - 1, by + 4);
  g.lineTo(bx - 9, by + 30);
  g.lineTo(bx + 15, by - 6);
  g.lineTo(bx + 2, by - 6);
  g.closePath();
  g.fill();

  // wordmark
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.font = '600 40px Georgia, "Times New Roman", serif';
  g.fillText('LIFE CYCLE', bx, by + r + 44);
  g.font = '600 22px Georgia, "Times New Roman", serif';
  g.fillText('POWER', bx, by + r + 72);
  g.fillRect(bx - 110, by + r + 64, 52, 2);
  g.fillRect(bx + 58, by + r + 64, 52, 2);

  // tagline
  g.fillStyle = '#f6b52c';
  g.font = '800 30px "Arial Narrow", "Helvetica Neue", Arial, sans-serif';
  g.textAlign = 'left';
  g.fillText('WE DELIVER', 1830, H * 0.86);

  // panel seams and door outlines
  g.strokeStyle = 'rgba(255,255,255,0.28)';
  g.lineWidth = 2;
  for (const [x, w, h] of [
    [1010, 70, 150],
    [1190, 100, 70],
    [1300, 70, 150],
    [1560, 60, 90],
    [1930, 70, 150],
  ]) {
    g.strokeRect(x, H - 14 - h, w, h);
  }
  g.strokeStyle = 'rgba(0,0,0,0.18)';
  for (let x = 256; x < W; x += 256) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, H);
    g.stroke();
  }

  // louvred grille near the control end
  g.fillStyle = 'rgba(200,210,220,0.9)';
  g.fillRect(1985, 30, 52, 150);
  g.fillStyle = 'rgba(40,55,70,0.8)';
  for (let y = 36; y < 176; y += 9) g.fillRect(1989, y, 44, 4);

  // conspicuity tape along the bottom edge
  for (let x = 0; x < W; x += 36) {
    g.fillStyle = (x / 36) % 2 ? '#d72a22' : '#f2f2f2';
    g.fillRect(x, H - 7, 36, 7);
  }
  return c;
}

export function wrapMaterial() {
  if (!_mat) {
    _tex = new THREE.CanvasTexture(drawWrap());
    _tex.colorSpace = THREE.SRGBColorSpace;
    _tex.anisotropy = 8;
    _tex.generateMipmaps = true;
    _mat = new THREE.MeshStandardMaterial({ map: _tex, roughness: 0.38, metalness: 0.05, envMapIntensity: 0.6 });
  }
  return _mat;
}

// Collects wrap panels for one component. `frame` maps trailer x to texture u:
// { x0, x1, u0, u1, y0, y1 } where y0..y1 is the full wrapped height.
export class WrapBuilder {
  constructor(frame) {
    this.f = frame;
    this.parts = [];
  }

  // A side panel from x0..x1, y0..y1 on the face at z (side = +1 or -1).
  side(x0, x1, y0, y1, z, s) {
    const f = this.f;
    const u = (x) => {
      const k = (x - f.x0) / (f.x1 - f.x0);
      const kk = s > 0 ? k : 1 - k; // keep text reading left to right on both sides
      return f.u0 + (f.u1 - f.u0) * kk;
    };
    const v = (y) => (y - f.y0) / (f.y1 - f.y0);
    const xa = s > 0 ? x0 : x1;
    const xb = s > 0 ? x1 : x0;
    const pos = [xa, y0, z, xb, y0, z, xb, y1, z, xa, y0, z, xb, y1, z, xa, y1, z];
    const uv = [];
    for (let i = 0; i < 6; i++) uv.push(u(pos[i * 3]), v(pos[i * 3 + 1]));
    const nrm = [];
    for (let i = 0; i < 6; i++) nrm.push(0, 0, s);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    this.parts.push(g);
    return this;
  }

  build() {
    if (!this.parts.length) return null;
    const g = mergeGeometries(this.parts, false);
    this.parts.forEach((p) => p.dispose());
    g.computeBoundingSphere();
    return g;
  }
}
