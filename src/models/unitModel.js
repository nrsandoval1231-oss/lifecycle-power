// Procedural, true-scale (1 unit = 1 ft) trailer-mounted turbine packages.
// Every trailer is built in its own local frame: +x = front (kingpin end),
// y = up from pad surface, z = across the trailer, origin at trailer centre.
import { GeoBuilder } from '../geo.js';
import { trailerSpecs } from '../plan.js';
import { WrapBuilder } from './livery.js';

export const COL = {
  steel: '#1e2226',
  steelLight: '#3c4248',
  tire: '#1b1d20',
  hub: '#d9dee2',
  white: '#eef0ef',
  offWhite: '#dfe3e5',
  accent: '#1aa9c8',
  body: '#16489c',
  bodyDark: '#0c2a66',
  roof: '#cfd5da',
  louver: '#4a525a',
  dark: '#2a3036',
  glass: '#22323d',
  galv: '#a9afb3',
  galvDark: '#7d8489',
  gen: '#5d7189',
  inlet: '#dfe3e6',
  aux: '#c8cdd1',
  yellow: '#e2b32c',
  red: '#b8322b',
  core: '#9aa2a8',
  coreHot: '#8a6f5a',
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function chassis(b, L, Wt, g, axles) {
  const deckY = 3.6;
  const neckY = 5.2;
  const lenMain = L - g;
  // main beams + deck
  b.box(lenMain, 0.9, Wt * 0.86, -g / 2, deckY - 0.75, 0, COL.steel);
  b.box(lenMain, 0.25, Wt, -g / 2, deckY - 0.12, 0, COL.steelLight);
  // side rails
  b.box(lenMain, 0.5, 0.25, -g / 2, deckY - 0.45, Wt / 2 - 0.12, COL.steel);
  b.box(lenMain, 0.5, 0.25, -g / 2, deckY - 0.45, -Wt / 2 + 0.12, COL.steel);
  // gooseneck
  b.box(g, 1.1, Wt * 0.9, L / 2 - g / 2, neckY - 0.55, 0, COL.steel);
  b.box(1.6, neckY - deckY + 0.6, Wt * 0.88, L / 2 - g - 0.3, (neckY + deckY) / 2 - 0.4, 0, COL.steel);
  // kingpin plate
  b.box(2.2, 0.4, 2.2, L / 2 - 3, neckY - 1.2, 0, COL.dark);
  // rear bumper + tail lights
  b.box(0.4, 0.7, Wt * 0.95, -L / 2 + 0.2, 2.6, 0, COL.steel);
  b.box(0.15, 0.3, 0.8, -L / 2 - 0.02, 2.9, Wt / 2 - 0.8, COL.red);
  b.box(0.15, 0.3, 0.8, -L / 2 - 0.02, 2.9, -Wt / 2 + 0.8, COL.red);
  // running gear
  const r = 1.65;
  const xs = [];
  for (let i = 0; i < axles; i++) xs.push(-L / 2 + 3.4 + i * 4.3);
  // long packages run a second tri-axle group mid-trailer, like the fleet units
  if (L >= 80) for (let i = 0; i < 3; i++) xs.push(-L / 2 + L * 0.4 + i * 4.3);
  for (const x of xs) {
    b.cyl(0.28, Wt - 1.0, x, r, 0, COL.steel, 'z', 8);
    for (const s of [1, -1]) {
      for (const k of [0, 1]) {
        const z = s * (Wt / 2 - 0.55 - k * 0.95);
        b.cyl(r, 0.82, x, r, z, COL.tire, 'z', 14);
        b.cyl(0.85, 0.86, x, r, z, COL.hub, 'z', 10);
      }
    }
    // suspension hanger
    b.box(0.6, 1.0, Wt * 0.7, x, deckY - 1.4, 0, COL.steel);
  }
  // mud flaps
  const xf = -L / 2 + 3.4 + (axles - 1) * 4.3 + 2.2;
  b.box(0.08, 1.4, 1.8, xf, 1.4, Wt / 2 - 1.1, COL.tire);
  b.box(0.08, 1.4, 1.8, xf, 1.4, -Wt / 2 + 1.1, COL.tire);
  return { deckY, neckY };
}

function landingGear(L, Wt, g) {
  const b = new GeoBuilder();
  const x = L / 2 - g - 1.6;
  for (const s of [1, -1]) {
    const z = s * (Wt / 2 - 1.2);
    b.box(0.7, 2.7, 0.7, x, 1.65, z, COL.steelLight);
    b.box(1.7, 0.25, 1.7, x, 0.13, z, COL.steel);
  }
  b.box(0.25, 0.25, Wt - 2.4, x, 2.6, 0, COL.steel);
  b.box(0.6, 0.6, 0.4, x, 2.4, Wt / 2 - 0.5, COL.yellow);
  return b.build();
}

function axleCount(L) {
  return L < 50 ? 2 : 3;
}

function buildMain(spec) {
  const L = spec.length;
  const Wt = spec.width;
  const g = clamp(0.16 * L, 7, 14);
  const comps = [];

  const cb = new GeoBuilder();
  const { deckY, neckY } = chassis(cb, L, Wt, g, axleCount(L));
  comps.push({ name: 'chassis', label: 'Trailer & running gear', geo: cb.build(), explode: [0, 0, 0], anchor: [-L / 2 + 6, 2, Wt / 2 + 1] });
  comps.push({ name: 'gear', label: null, geo: landingGear(L, Wt, g), anim: 'gear', explode: [0, 0, 0] });

  const Wb = Wt - 0.4;
  const xr = -L / 2;
  const genA = xr + 0.5;
  const genB = xr + 0.24 * L;
  const encA = genB;
  const encB = xr + 0.62 * L;
  const auxA = encB;
  const auxB = L / 2 - g;
  const cabA = auxB;
  const cabB = L / 2 - 0.4;
  const roof = 13.2; // one continuous wrapped body, like the fleet units
  // wrap frame: the graphic runs the full body length, deck to roof
  const frame = { x0: genA, x1: cabB, u0: 0, u1: 1, y0: deckY, y1: roof };
  const zf = Wb / 2 + 0.06;
  const body = (b, w, x0, x1, y0) => {
    b.block(x1 - x0, roof - y0, Wb, (x0 + x1) / 2, y0, 0, COL.body);
    b.block(x1 - x0, 0.12, Wb - 0.3, (x0 + x1) / 2, roof, 0, COL.roof);
    w.side(x0, x1, y0, roof, zf, 1).side(x0, x1, y0, roof, -zf, -1);
  };

  // Generator end
  {
    const b = new GeoBuilder();
    const w = new WrapBuilder(frame);
    body(b, w, genA, genB, deckY);
    const len = genB - genA;
    const cx = (genA + genB) / 2;
    b.box(0.1, 6, Wb * 0.7, genA - 0.05, deckY + 4.6, 0, COL.bodyDark); // rear door panel
    const fr = Math.min(Wb * 0.3, len * 0.3);
    b.cyl(fr, 0.8, cx, roof + 0.4, 0, COL.dark, 'y', 18);
    b.cyl(fr * 0.85, 0.85, cx, roof + 0.45, 0, COL.louver, 'y', 18);
    comps.push({ name: 'generator', label: 'Generator end', geo: b.build(), wrap: w.build(), explode: [-(0.1 * L + 4), 1.5, 0], anchor: [cx, roof + 1, 0] });
  }

  // Gas turbine core (hidden inside the enclosure until exploded)
  {
    const b = new GeoBuilder();
    const len = encB - encA;
    const cx = (encA + encB) / 2;
    const cy = deckY + 3.6;
    const r = Math.min(Wb * 0.22, 2.4);
    b.block(len * 0.92, 0.8, Wb * 0.7, cx, deckY, 0, COL.steel);
    b.cyl(r * 1.25, len * 0.14, encB - len * 0.12, cy, 0, COL.core, 'x', 18); // bellmouth / inlet plenum
    b.cyl(r, len * 0.32, cx + len * 0.12, cy, 0, COL.core, 'x', 18); // compressor
    b.cyl(r * 1.15, len * 0.14, cx - len * 0.1, cy, 0, COL.coreHot, 'x', 18); // combustor
    b.cyl(r * 0.95, len * 0.16, cx - len * 0.25, cy, 0, COL.coreHot, 'x', 18); // turbine
    b.cyl(r * 1.3, len * 0.12, encA + len * 0.09, cy, 0, COL.galvDark, 'x', 18); // exhaust collector
    b.cyl(0.5, len * 0.4, encA - 0.2, cy, 0, COL.galv, 'x', 10); // drive shaft to generator
    for (const s of [1, -1]) b.box(len * 0.06, cy - deckY, 0.4, cx, deckY + (cy - deckY) / 2, s * r * 0.9, COL.steel);
    comps.push({ name: 'core', label: 'Gas turbine core', geo: b.build(), explode: [0, 0, 0], anchor: [cx, cy + r + 0.5, 0] });
  }

  // Turbine enclosure
  {
    const b = new GeoBuilder();
    const w = new WrapBuilder(frame);
    body(b, w, encA, encB, deckY);
    const len = encB - encA;
    const cx = (encA + encB) / 2;
    // stack collector box on roof
    const r = clamp(0.035 * L, 1.3, 3.6);
    const xs = encA + len * 0.22;
    b.block(r * 2.6, 1.2, Math.min(Wb, r * 2.6), xs, roof, 0, COL.galvDark);
    // vent hoods
    b.block(2.2, 0.9, 2.2, encA + len * 0.45, roof, Wb * 0.25, COL.galv);
    b.block(2.2, 0.9, 2.2, encA + len * 0.45, roof, -Wb * 0.25, COL.galv);
    comps.push({ name: 'enclosure', label: 'Turbine enclosure', geo: b.build(), wrap: w.build(), explode: [0, 11, 0], anchor: [cx, roof, Wb / 2] });

    // Exhaust stack (hinges up from lying flat over the generator end)
    const sb = new GeoBuilder();
    const hS = clamp(0.3 * L, 11, 30);
    const y0 = roof + 1.2;
    sb.cyl(r, hS, xs, y0 + hS / 2, 0, COL.galv, 'y', 20);
    sb.cyl(r * 1.08, 0.7, xs, y0 + hS - 0.35, 0, COL.galvDark, 'y', 20);
    sb.cyl(r * 1.06, 0.5, xs, y0 + hS * 0.45, 0, COL.galvDark, 'y', 20);
    sb.cyl(r * 1.12, 0.8, xs, y0 + 0.4, 0, COL.galvDark, 'y', 20);
    comps.push({
      name: 'stack',
      label: 'Exhaust stack',
      geo: sb.build(),
      anim: 'stack',
      pivot: [xs - r, y0],
      explode: [-3, 17, 0],
      anchor: [xs, y0 + hS, 0],
      stackTop: [xs, y0 + hS, 0],
      stackR: r,
    });

    // Air inlet filter house (raises hydraulically above the enclosure):
    // galvanised box with stacked weather hoods, as on the fleet units.
    const ib = new GeoBuilder();
    const li = len * 0.5;
    const xi = encA + len * 0.68;
    const hi = clamp(0.1 * L, 4.5, 10);
    const rise = clamp(0.05 * L, 2, 5);
    const wi = Wb + 1.2;
    const yb = roof + rise;
    ib.block(li * 0.55, rise + 2.2, Wb * 0.55, xi, roof - 2, 0, COL.galvDark); // duct
    ib.block(li, hi, wi, xi, yb, 0, COL.inlet);
    ib.block(li + 0.4, 0.35, wi + 0.4, xi, yb + hi, 0, COL.galv);
    const nS = Math.max(3, Math.round(li / 5));
    for (let k = 0; k <= nS; k++) ib.box(0.18, hi, wi + 0.1, xi - li / 2 + (k * li) / nS, yb + hi / 2, 0, COL.galv); // panel seams
    for (const s of [1, -1]) {
      const zf2 = s * (wi / 2 + 0.05);
      const rows = Math.max(2, Math.round(hi / 2.4));
      for (let k = 0; k < rows; k++) {
        const yy = yb + 0.7 + (k + 0.5) * ((hi - 1.0) / rows);
        ib.box(li * 0.9, 0.5, 0.9, xi, yy + 0.35, s * (wi / 2 + 0.45), COL.galv, [s * 0.5, 0, 0]); // weather hood
        ib.box(li * 0.86, (hi - 1.2) / rows - 0.5, 0.06, xi, yy, zf2, COL.galvDark);
      }
    }
    comps.push({ name: 'inlet', label: 'Air inlet filter house', geo: ib.build(), anim: 'inlet', rise, explode: [4, 19, 0], anchor: [xi, yb + hi, 0] });
  }

  // Auxiliary module: lube oil, fuel gas train, coolers
  {
    const b = new GeoBuilder();
    const w = new WrapBuilder(frame);
    body(b, w, auxA, auxB, deckY);
    const len = auxB - auxA;
    const cx = (auxA + auxB) / 2;
    const nf = len > 14 ? 2 : 1;
    const fr = Math.min(Wb * 0.32, (len / nf) * 0.36);
    for (let i = 0; i < nf; i++) {
      const fx = auxA + ((i + 0.5) * len) / nf;
      b.block(fr * 2.3, 0.9, fr * 2.3, fx, roof, 0, COL.galv);
      b.cyl(fr, 0.2, fx, roof + 1.0, 0, COL.dark, 'y', 18);
    }
    comps.push({ name: 'aux', label: 'Lube oil & cooling module', geo: b.build(), wrap: w.build(), explode: [0.05 * L + 4, 3, 0], anchor: [cx, roof + 1.2, 0] });
  }

  // Control cab over the gooseneck (same wrapped body, higher floor)
  let beacon;
  {
    const b = new GeoBuilder();
    const w = new WrapBuilder(frame);
    body(b, w, cabA, cabB, neckY);
    const len = cabB - cabA;
    const cx = (cabA + cabB) / 2;
    b.box(0.08, 1.6, Wb * 0.6, cabB + 0.03, 10.4, 0, COL.glass); // front window
    // split-unit AC on the front face and stairs to the door
    b.block(0.9, 2.2, 3.2, cabB + 0.45, 8.2, Wb * 0.18, '#eef0f1');
    for (let k = 0; k < 6; k++) b.box(2.6, 0.18, 1.4, cabA + 2.2, (k + 1) * (neckY / 6), Wb / 2 + 0.9 + (5 - k) * 0.22, COL.steelLight);
    b.box(0.12, 3.2, 0.12, cabA + 0.85, neckY + 1.4, Wb / 2 + 1.6, COL.yellow);
    b.box(0.12, 3.2, 0.12, cabA + 3.55, neckY + 1.4, Wb / 2 + 1.6, COL.yellow);
    beacon = [cx - len * 0.25, roof + 0.5, 0];
    b.cyl(0.18, 1.0, beacon[0], roof + 0.5, Wb * 0.25, COL.galvDark, 'y', 6); // antenna mast
    comps.push({ name: 'cab', label: 'Control cab', geo: b.build(), wrap: w.build(), explode: [0.08 * L + 7, 4, 0], anchor: [cx, roof + 1.2, 0] });
  }

  return { comps, beacon };
}

function buildAux(spec, index) {
  const L = spec.length;
  const Wt = spec.width;
  const g = clamp(0.16 * L, 7, 12);
  const comps = [];
  const cb = new GeoBuilder();
  const { deckY } = chassis(cb, L, Wt, g, axleCount(L));
  comps.push({ name: 'chassis', label: null, geo: cb.build(), explode: [0, 2, 7 + index * 5] });
  comps.push({ name: 'gear', label: null, geo: landingGear(L, Wt, g), anim: 'gear', explode: [0, 2, 7 + index * 5] });

  const b = new GeoBuilder();
  const a = -L / 2 + 0.6;
  const e = L / 2 - g - 0.5;
  const len = e - a;
  const cx = (a + e) / 2;
  const Wb = Wt - 0.3;
  let wrap = null;
  if (spec.kind === 'control') {
    const top = 12.6;
    b.block(len, top - deckY, Wb, cx, deckY, 0, COL.body);
    b.block(len, 0.12, Wb - 0.3, cx, top, 0, COL.roof);
    const w = new WrapBuilder({ x0: a, x1: e, u0: 0.5, u1: 1, y0: deckY, y1: top });
    w.side(a, e, deckY, top, Wb / 2 + 0.06, 1).side(a, e, deckY, top, -Wb / 2 - 0.06, -1);
    wrap = w.build();
    for (let i = 0; i < 2; i++) b.block(3.4, 1.4, Wb * 0.55, a + 4 + i * (len - 8), top + 0.12, 0, COL.galv);
  } else {
    const top = 4.6;
    b.block(len, top - deckY, Wb, cx, deckY, 0, COL.steelLight);
    const tr = Math.min(2.6, Wb * 0.28);
    b.cyl(tr, len * 0.45, a + len * 0.27, top + tr, Wb * 0.22, COL.offWhite, 'x', 16);
    b.cyl(tr * 0.8, len * 0.35, a + len * 0.24, top + tr * 0.8, -Wb * 0.24, COL.offWhite, 'x', 16);
    // cooler bank
    const cl = len * 0.38;
    const ccx = e - cl / 2;
    b.block(cl, 5.4, Wb, ccx, top, 0, COL.aux);
    b.slats(Math.max(3, Math.round(cl / 1.4)), 'x', cl * 0.8, 0.3, 3.2, 0.1, ccx, top + 2.8, Wb / 2 + 0.03, COL.louver);
    b.slats(Math.max(3, Math.round(cl / 1.4)), 'x', cl * 0.8, 0.3, 3.2, 0.1, ccx, top + 2.8, -Wb / 2 - 0.03, COL.louver);
    const nf = Math.max(1, Math.round(cl / 8));
    for (let i = 0; i < nf; i++) {
      const fx = ccx - cl / 2 + ((i + 0.5) * cl) / nf;
      b.cyl(Math.min(Wb * 0.38, (cl / nf) * 0.4), 0.3, fx, top + 5.55, 0, COL.dark, 'y', 18);
    }
    // pumps + yellow pipe runs
    b.block(2.4, 2.0, 2.0, a + len * 0.6, top, 0, COL.gen);
    b.cyl(0.35, len * 0.9, cx, top + 0.5, Wb / 2 - 0.6, COL.yellow, 'x', 8);
    b.cyl(0.28, len * 0.9, cx, top + 1.2, Wb / 2 - 0.6, COL.yellow, 'x', 8);
  }
  comps.push({
    name: 'body',
    label: spec.label,
    geo: b.build(),
    wrap,
    explode: [0, 2, 7 + index * 5],
    anchor: [cx, spec.kind === 'control' ? 13 : 10.4, 0],
  });
  return { comps };
}

export function buildUnitModel(unit) {
  const specs = trailerSpecs(unit);
  const trailers = specs.map((spec, i) => {
    if (spec.kind === 'main') {
      const m = buildMain(spec);
      return { spec, comps: m.comps, beacon: m.beacon };
    }
    return { spec, comps: buildAux(spec, i).comps };
  });
  return { unit, trailers };
}
