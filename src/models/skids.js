// Balance-of-plant skids: step-up transformer, switchgear lineup, gas
// conditioning skid and the pipeline tap at the pad edge.
import { GeoBuilder } from '../geo.js';
import { COL } from './unitModel.js';

export function buildTransformer() {
  const b = new GeoBuilder();
  const gray = '#8f989e';
  b.block(16, 0.9, 20, 0, 0, 0, '#9a9a94'); // concrete/steel skid
  b.block(9, 8.5, 11, 0, 0.9, 0, gray); // main tank
  b.block(9.4, 0.5, 11.4, 0, 9.4, 0, '#7f878d');
  // radiator banks
  for (const s of [1, -1]) {
    for (let i = 0; i < 6; i++) b.box(0.25, 7, 3.4, s * (4.5 + 0.5 + i * 0.42), 5.0, 0, '#848c92');
    b.box(3.2, 0.4, 3.6, s * 6.0, 8.6, 0, '#7f878d');
  }
  // conservator
  b.cyl(1.2, 8, -2.5, 12.2, 0, gray, 'z', 14);
  b.box(0.4, 2.2, 0.4, -2.5, 10.8, 3, '#7f878d');
  // HV bushings
  for (let i = 0; i < 3; i++) {
    const z = -3 + i * 3;
    b.cyl(0.42, 3.4, 2.2, 11.6, z, '#6f4a35', 'y', 10, 0.32);
    for (let k = 0; k < 4; k++) b.cyl(0.6, 0.18, 2.2, 10.4 + k * 0.7, z, '#6f4a35', 'y', 10);
  }
  // LV throat
  b.block(3, 3, 4, 0, 4, 6.8, gray);
  b.block(1.2, 1.2, 1.2, 3.5, 0.9, -6.5, '#f0c419'); // warning sign box
  return b.build();
}

export function buildSwitchgear() {
  const b = new GeoBuilder();
  const len = 34;
  b.block(12, 0.8, len, 0, 0, 0, COL.steel);
  b.block(10, 9.2, len - 1, 0, 0.8, 0, '#cfd4d7');
  b.block(10.6, 0.4, len - 0.4, 0, 10.0, 0, '#b8bfc4');
  const n = 9;
  for (let i = 0; i < n; i++) {
    const z = -len / 2 + 1.5 + (i + 0.5) * ((len - 3) / n);
    for (const s of [1, -1]) {
      b.box(0.08, 7.4, (len - 3) / n - 0.4, s * 5.02, 5.2, z, '#bcc3c8');
      b.box(0.1, 0.9, 0.3, s * 5.06, 6.4, z + 0.8, COL.dark);
    }
  }
  b.block(3.4, 1.4, 4, 0, 10.4, -len / 2 + 4, '#e6e8e9'); // HVAC
  b.block(3.4, 1.4, 4, 0, 10.4, len / 2 - 4, '#e6e8e9');
  // stair + platform
  b.block(3, 0.3, 4, 6.8, 2.8, len / 2 - 5, COL.steelLight);
  for (let k = 0; k < 4; k++) b.box(1.2, 0.18, 4, 9.2 - k * 0.7, k * 0.7 + 0.5, len / 2 - 5, COL.steelLight);
  b.box(0.12, 3.4, 0.12, 8.2, 4.4, len / 2 - 3.1, COL.yellow);
  return b.build();
}

export function buildGasSkid() {
  const b = new GeoBuilder();
  b.block(34, 0.8, 14, 0, 0, 0, COL.steel);
  // filter separators
  for (let i = 0; i < 2; i++) {
    b.cyl(1.8, 11, -11 + i * 5, 6.3, -2.5, '#e3e5e2', 'y', 16);
    b.sphere(1.8, -11 + i * 5, 11.8, -2.5, '#e3e5e2', 14);
    b.block(1.8, 0.8, 1.8, -11 + i * 5, 0.8, -2.5, COL.steelLight);
  }
  // meter run + regulators (gas yellow)
  b.cyl(0.6, 26, 0, 3.2, 3.6, COL.yellow, 'x', 12);
  b.cyl(0.6, 26, 0, 3.2, 1.0, COL.yellow, 'x', 12);
  for (let i = 0; i < 4; i++) {
    b.block(1.4, 1.8, 1.4, -6 + i * 5, 2.4, 3.6, '#3b6fb0');
    b.cyl(0.55, 1.4, -6 + i * 5, 4.9, 3.6, COL.red, 'z', 10);
  }
  // fuel gas heater
  b.cyl(2.0, 9, 10, 3.6, -2.6, '#c1c6ca', 'x', 16);
  b.cyl(0.3, 6, 13, 9.5, -3.5, COL.galv, 'y', 8);
  // pipe rack posts + handrail
  for (let i = 0; i < 5; i++) b.box(0.3, 3.4, 0.3, -14 + i * 7, 2.5, 6.6, COL.yellow);
  b.box(30, 0.2, 0.2, 0, 4.2, 6.6, COL.yellow);
  return b.build();
}

export function buildGasTap() {
  const b = new GeoBuilder();
  // riser out of the ground at the pad edge, valve, fenced
  b.block(12, 0.4, 12, 0, 0, 0, '#a59d8c');
  b.cyl(0.75, 3.6, 0, 1.8, 0, COL.yellow, 'y', 12);
  b.cyl(0.75, 6, 3, 3.2, 0, COL.yellow, 'x', 12);
  b.block(1.6, 1.6, 1.6, 0, 3.3, 0, '#3b6fb0');
  b.cyl(0.9, 0.18, 0, 5.1, 0, COL.red, 'y', 14);
  // fence
  for (const [x, z] of [[-6, -6], [6, -6], [6, 6], [-6, 6]]) b.box(0.25, 5, 0.25, x, 2.5, z, COL.galvDark);
  for (const [x, z, sx, sz] of [[0, -6, 12, 0.08], [0, 6, 12, 0.08], [-6, 0, 0.08, 12], [6, 0, 0.08, 12]]) {
    b.box(sx, 4.4, sz, x, 2.4, z, '#8a9298');
  }
  return b.build();
}

export function buildMarkerPost() {
  const b = new GeoBuilder();
  b.cyl(0.22, 4.2, 0, 2.1, 0, COL.yellow, 'y', 8);
  b.cyl(0.26, 0.9, 0, 4.0, 0, COL.red, 'y', 8);
  return b.build();
}

// Battery storage container (20 ft, long axis along z) with its inverter /
// power-conversion cabinet and HVAC on the ends.
export function buildBess() {
  const b = new GeoBuilder();
  b.block(9.4, 0.6, 22, 0, 0, 0, '#8c9399'); // steel skid
  b.block(8.4, 9.2, 20, 0, 0.6, 0, '#eceff1');
  b.block(8.6, 0.25, 20.2, 0, 9.8, 0, '#d4d9dd');
  for (const s of [1, -1]) {
    for (let i = 0; i < 4; i++) {
      const z = -7.2 + i * 4.8;
      b.box(0.06, 7.6, 4.2, s * 4.23, 4.8, z, '#d9dee2'); // door leaves
      b.box(0.1, 0.9, 0.18, s * 4.26, 4.6, z + 1.4, '#59626a'); // handles
    }
    b.box(0.08, 0.5, 19.6, s * 4.24, 9.0, 0, '#2a9fd6'); // blue band
  }
  b.block(6.4, 3.4, 1.8, 0, 5.2, 10.9, '#c9ced2'); // HVAC unit
  b.slats(5, 'x', 5, 0.3, 2.6, 0.1, 0, 6.9, 11.85, '#7d868d');
  b.block(5.6, 6.2, 1.6, 0, 0.6, -10.8, '#bfc5ca'); // PCS cabinet
  b.box(4.6, 0.12, 0.08, 0, 5.8, -11.62, '#f0c419'); // warning strip
  return b.build();
}

// Plant control house (power / energy management systems), long axis along x.
export function buildControlHouse() {
  const b = new GeoBuilder();
  b.block(34, 0.8, 13, 0, 0, 0, '#7f878d');
  b.block(32, 10, 11.5, 0, 0.8, 0, '#e4e8eb');
  b.block(32.6, 0.5, 12.1, 0, 10.8, 0, '#c3c9ce');
  for (const s of [1, -1]) {
    b.box(30, 0.6, 0.08, 0, 8.6, s * 5.8, '#1a6fcf');
    for (let i = 0; i < 4; i++) b.box(3.4, 2.0, 0.1, -10 + i * 6.8, 6.2, s * 5.8, '#2b3a46'); // windows
  }
  b.box(3.2, 7, 0.1, 13, 4.4, 5.8, '#c3c9ce'); // door
  for (let k = 0; k < 4; k++) b.box(4, 0.18, 1.2, 13, k * 0.2 + 0.2, 7 + (3 - k) * 1.0, '#5d646b'); // steps
  for (let i = 0; i < 3; i++) b.block(3.6, 1.6, 4, -11 + i * 8, 11.3, 0, '#f0f2f3'); // rooftop HVAC
  b.cyl(0.25, 18, -15, 20.3, -4.5, '#a9afb3', 'y', 8); // comms mast
  b.cyl(1.1, 0.3, -15, 28.5, -4.5, '#dfe3e6', 'x', 14); // dish
  return b.build();
}

// Containerised diesel black-start generator, long axis along x.
export function buildBlackStart() {
  const b = new GeoBuilder();
  b.block(31, 0.8, 10, 0, 0, 0, '#6f777d');
  b.block(29, 9, 8.6, 0, 0.8, 0, '#4b5a63');
  b.block(29.4, 0.3, 9, 0, 9.8, 0, '#3e4a52');
  b.slats(9, 'z', 7, 0.1, 6, 0.4, 14.55, 5.2, 0, '#2b3339'); // radiator grille
  for (const s of [1, -1]) {
    for (let i = 0; i < 3; i++) b.box(4, 6.6, 0.08, -9 + i * 7, 4.6, s * 4.32, '#56666f');
    b.box(27, 0.4, 0.08, 0, 8.6, s * 4.33, '#f0c419');
  }
  b.cyl(0.8, 5, -8, 12.6, 1.8, '#9aa1a6', 'y', 12); // exhaust
  b.cyl(0.9, 0.4, -8, 15.2, 1.8, '#5f676c', 'y', 12);
  b.block(10, 3, 6, -24, 0, 0, '#c9ced2'); // day tank
  return b.build();
}

// Customer substation at the data center: fenced yard, two transformers, a
// switchgear house and a dead-end structure where the utility line will land.
export function buildCustomerSub() {
  const b = new GeoBuilder();
  const X = 56;
  const Z = 48;
  b.block(X, 0.3, Z, 0, 0, 0, '#c9c4b8'); // crushed rock
  const xf = buildTransformer();
  b.geom(xf.clone(), null, [-12, 0.3, -8], [0, 0, 0], [0.8, 0.8, 0.8]);
  b.geom(xf.clone(), null, [-12, 0.3, 14], [0, 0, 0], [0.8, 0.8, 0.8]);
  xf.dispose();
  b.block(14, 10, 26, 14, 0.3, 2, '#e1e5e8'); // switchgear house
  b.block(14.4, 0.4, 26.4, 14, 10.3, 2, '#c3c9ce');
  b.box(0.08, 0.6, 24, 21.05, 8.2, 2, '#1a6fcf');
  // dead-end structure for the future utility tie
  for (const z of [-20, -6]) b.box(1, 34, 1, 22, 17.3, z, '#9aa2a8');
  b.box(1, 1.2, 16, 22, 33, -13, '#9aa2a8');
  for (let i = 0; i < 3; i++) b.cyl(0.35, 3.2, 22, 30.6, -17 + i * 4, '#d7d0c4', 'y', 8);
  // fence
  for (const [x, z, sx, sz] of [
    [0, -Z / 2, X, 0.1],
    [0, Z / 2, X, 0.1],
    [-X / 2, 0, 0.1, Z],
    [X / 2, 0, 0.1, Z],
  ]) {
    b.box(sx, 7, sz, x, 3.8, z, '#9ba3a8');
  }
  for (let i = 0; i <= 8; i++) {
    b.box(0.3, 8, 0.3, -X / 2 + (i * X) / 8, 4, -Z / 2, '#7d8489');
    b.box(0.3, 8, 0.3, -X / 2 + (i * X) / 8, 4, Z / 2, '#7d8489');
  }
  return b.build();
}
