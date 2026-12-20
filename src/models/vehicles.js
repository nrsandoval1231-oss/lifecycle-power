// Haul tractor, pickup truck and a 6 ft person, all true scale.
import { GeoBuilder } from '../geo.js';
import { COL } from './unitModel.js';

// Tractor frame: fifth wheel at x = 0, front bumper at x = +16, +x forward.
export function buildTractor() {
  const paint = new GeoBuilder();
  const rest = new GeoBuilder();
  const W = 8.4;
  // frame rails
  rest.box(20.5, 0.9, 3.2, 5.5, 3.1, 0, COL.steel);
  // tires
  const axles = [
    { x: 12.4, dual: false },
    { x: 2.15, dual: true },
    { x: -2.15, dual: true },
  ];
  for (const a of axles) {
    for (const s of [1, -1]) {
      if (a.dual) {
        rest.cyl(1.75, 0.85, a.x, 1.75, s * (W / 2 - 0.55), COL.tire, 'z', 14);
        rest.cyl(1.75, 0.85, a.x, 1.75, s * (W / 2 - 1.5), COL.tire, 'z', 14);
      } else {
        rest.cyl(1.75, 0.95, a.x, 1.75, s * (W / 2 - 0.6), COL.tire, 'z', 14);
      }
      rest.cyl(0.9, 0.98, a.x, 1.75, s * (W / 2 - 0.55), COL.hub, 'z', 10);
    }
  }
  // fifth wheel
  rest.box(4.2, 0.5, 4.2, 0, 4.0, 0, COL.dark);
  // drive-axle fenders
  for (const s of [1, -1]) rest.box(8.6, 0.25, 2.2, 0, 3.95, s * (W / 2 - 1.0), COL.dark);
  // fuel tanks
  for (const s of [1, -1]) rest.cyl(1.1, 3.6, 6.8, 2.9, s * (W / 2 - 1.1), COL.galv, 'x', 14);
  // exhaust stacks
  for (const s of [1, -1]) rest.cyl(0.28, 9.5, 4.7, 8.2, s * 3.0, COL.galv, 'y', 10);
  // cab + hood (painted)
  paint.block(6.0, 7.2, W - 0.2, 8.2, 4.0, 0, '#ffffff');
  paint.block(4.6, 3.0, W - 1.6, 13.6, 3.6, 0, '#ffffff');
  paint.box(4.4, 0.8, W - 1.3, 13.7, 6.5, 0, '#ffffff', [0, 0, -0.08]);
  for (const s of [1, -1]) paint.box(3.4, 0.5, 1.6, 13.2, 4.1, s * (W / 2 - 0.6), '#ffffff');
  // roof fairing
  paint.box(5.6, 1.1, W - 0.6, 7.9, 11.7, 0, '#ffffff', [0, 0, -0.12]);
  // glass
  rest.box(0.1, 2.4, W - 1.0, 11.22, 9.3, 0, COL.glass, [0, 0, 0.12]);
  for (const s of [1, -1]) rest.box(2.6, 2.2, 0.1, 9.6, 9.3, s * (W / 2 - 0.05), COL.glass);
  // grille + bumper + lights
  rest.box(0.2, 2.6, 3.4, 15.95, 5.1, 0, COL.galv);
  rest.box(0.6, 0.8, W - 0.6, 16.0, 3.2, 0, COL.galv);
  for (const s of [1, -1]) rest.box(0.15, 0.45, 0.8, 16.0, 4.6, s * 2.6, '#f4f1e0');
  // mirrors
  for (const s of [1, -1]) rest.box(0.3, 1.4, 0.2, 11.0, 9.1, s * (W / 2 + 0.6), COL.dark);
  // steps
  for (const s of [1, -1]) rest.box(1.8, 0.2, 0.7, 9.4, 2.2, s * (W / 2 - 0.2), COL.galv);
  return { paint: paint.build(), rest: rest.build() };
}

export function buildPickup() {
  const b = new GeoBuilder();
  const W = 6.7;
  const white = '#f2f2ef';
  b.block(19, 1.6, W, 0, 1.6, 0, white); // lower body
  b.block(7.0, 1.8, W, -5.4, 3.2, 0, white); // bed sides
  b.block(6.4, 0.2, W - 0.6, -5.4, 4.8, 0, '#2c3136'); // bed liner peek
  b.block(4.2, 1.6, W, 6.6, 3.2, 0, white); // hood
  b.block(7.4, 3.0, W - 0.1, 0.6, 3.2, 0, white); // cab
  b.box(0.1, 1.5, W - 0.7, 4.3, 5.3, 0, COL.glass, [0, 0, 0.35]);
  b.box(0.1, 1.4, W - 0.7, -3.1, 5.3, 0, COL.glass);
  for (const s of [1, -1]) b.box(6.2, 1.4, 0.08, 0.6, 5.3, s * (W / 2 + 0.01), COL.glass);
  for (const x of [6.2, -5.8]) for (const s of [1, -1]) {
    b.cyl(1.5, 0.95, x, 1.5, s * (W / 2 - 0.45), COL.tire, 'z', 14);
    b.cyl(0.75, 1.0, x, 1.5, s * (W / 2 - 0.45), COL.hub, 'z', 10);
  }
  b.box(0.4, 0.6, W, 9.55, 1.9, 0, COL.galv);
  b.box(0.4, 0.5, W, -9.55, 1.8, 0, COL.galv);
  b.box(1.2, 0.35, 0.5, 4.8, 5.0, 0, '#d8742a'); // amber roof light bar
  b.box(1.4, 0.35, 0.5, 0.6, 6.32, 0, '#d8742a');
  return b.build();
}

export function buildPerson() {
  const b = new GeoBuilder();
  // 6 ft total height
  for (const s of [1, -1]) b.block(0.38, 2.9, 0.42, 0, 0, s * 0.27, '#2f3f5c'); // legs
  b.block(0.5, 0.25, 0.5, 0.08, 0, 0.27, '#3a2c20');
  b.block(0.5, 0.25, 0.5, 0.08, 0, -0.27, '#3a2c20');
  b.block(0.62, 2.0, 1.25, 0, 2.85, 0, '#f07d1a'); // hi-vis torso
  b.box(0.64, 0.14, 1.27, 0, 3.4, 0, '#e8e3c8');
  b.box(0.64, 0.14, 1.27, 0, 4.1, 0, '#e8e3c8');
  for (const s of [1, -1]) b.box(0.3, 1.8, 0.3, 0, 3.75, s * 0.78, '#f07d1a', [0, 0, 0]);
  b.sphere(0.36, 0, 5.3, 0, '#c99a77', 12);
  b.cyl(0.46, 0.32, 0, 5.62, 0, '#f6f6f2', 'y', 14); // hard hat
  b.cyl(0.56, 0.06, 0.06, 5.48, 0, '#f6f6f2', 'y', 14);
  return b.build();
}
