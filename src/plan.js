// Pure sizing + layout math (no three.js). All distances in feet.
// Site coordinates: +x to the right (toward the customer load), +z toward the
// public road, y up. The plant's front row edge sits on z = 0 and rows extend
// toward -z.
import { getUnit } from './units.js';

export const RULES = {
  spacing: 30, // ft between neighbouring units (and between column pairs)
  lane: 40, // ft fire / access lane between facing columns
  frontDrive: 56, // ft perimeter drive between front row and pad edge
  derate: 0.8, // "West Texas summer" output multiplier
  unitsPerDay: 4, // crews can start at most this many units per day
  laneLineOffset: 14, // ft from lane centre to the haul line
  tractorRail: 16, // ft from fifth wheel to tractor front bumper
  // Data-center bridge power: a grid-forming battery rides through GPU load
  // swings and block loads while the turbines follow. Industry guidance runs
  // about 15-25% of peak load; 20% for 2 hours is used here.
  bessFrac: 0.2,
  bessHours: 2,
  bessContainerMWh: 5, // one 20 ft container
};

export const SITE_TYPES = [
  { id: 'dc', label: 'Data center', short: 'Data center' },
  { id: 'frac', label: 'Well pad (frac spread)', short: 'Frac spread' },
  { id: 'mid', label: 'Midstream compressor station', short: 'Compressor station' },
  { id: 'sub', label: 'Utility substation', short: 'Substation' },
];

export function trailerSpecs(unit) {
  // Splits the footprint width into the main turbine trailer + aux trailers.
  const aux = unit.auxTrailers || [];
  const W = unit.widthFt;
  const L = unit.lengthFt;
  const auxW = 8.5;
  const mainW = aux.length ? Math.min(11.5, W - aux.length * (auxW + 2)) : W;
  const gap = aux.length ? (W - mainW - aux.length * auxW) / aux.length : 0;
  const list = [];
  // Order across the footprint (local z, from -W/2): main first, then aux.
  let z = -W / 2;
  list.push({ kind: 'main', label: unit.name + ' turbine-generator trailer', length: L, width: mainW, z: z + mainW / 2 });
  z += mainW + gap;
  aux.forEach((a) => {
    const len = Math.round(L * (a.lengthFrac || 0.65));
    list.push({ kind: a.kind || 'aux', label: a.label, length: len, width: auxW, z: z + auxW / 2 });
    z += auxW + gap;
  });
  // x: every trailer's front (kingpin end) is flush with the footprint front.
  list.forEach((t) => (t.x = L / 2 - t.length / 2));
  return list;
}

export function loadFootprint(type, mw) {
  switch (type) {
    case 'frac':
      return { sx: 300, sz: 250 };
    case 'mid':
      return { sx: 280, sz: 260 };
    case 'sub':
      return { sx: 250, sz: 230 };
    default: {
      const len = Math.min(500, Math.max(240, 200 + mw * 2));
      return { sx: 150, sz: len };
    }
  }
}

export function formatDuration(hours) {
  if (hours < 48) return { value: String(Math.round(hours)), unit: hours === 1 ? 'hr' : 'hrs' };
  const d = hours / 24;
  return { value: d >= 10 ? d.toFixed(0) : d.toFixed(1).replace(/\.0$/, ''), unit: 'days' };
}

export function computePlan(cfg) {
  const unit = getUnit(cfg.unit);
  const derateK = cfg.derate ? RULES.derate : 1;
  const unitMW = unit.mw * derateK;
  const nBase = Math.max(1, Math.ceil(cfg.mw / unitMW - 1e-9));
  const count = nBase + (cfg.n1 ? 1 : 0);
  const installedMW = count * unitMW;
  const firmMW = (count - 1) * unitMW; // capacity with the largest unit out
  // Crews work units in parallel, but can start at most 4 per day.
  const hours = Math.floor((count - 1) / RULES.unitsPerDay) * 24 + unit.installHours;

  const layout = computeLayout(unit, count, cfg, installedMW);
  const gp = layout.genPad;
  const acres = ((gp.x1 - gp.x0) * (gp.z1 - gp.z0)) / 43560;

  return {
    cfg: { ...cfg },
    callouts: callouts(unit, count, layout, cfg),
    unit,
    unitMW,
    derateK,
    nBase,
    count,
    installedMW,
    firmMW,
    firmShort: firmMW + 1e-6 < cfg.mw,
    hours,
    acres,
    layout,
  };
}

// Named equipment for the on-screen callouts (site-local positions).
function callouts(unit, count, L, cfg) {
  const out = [];
  const add = (text, x, y, z, key) => out.push({ text, pos: [x, y, z], key });
  const pl = L.plant;
  add(`${unit.name} turbine-generators × ${count}`, (pl.x0 + pl.x1) / 2, 46, (pl.z0 + pl.z1) / 2, 'units');
  add('Gas pipeline tap', L.gas.entry.x, 12, L.gas.entry.z, 'gas');
  add('Fuel gas metering & conditioning', L.gas.skid.x, 20, L.gas.skid.z, 'gas');
  const t0 = L.island.transformers[0];
  add('Generator step-up transformers', t0.x, 22, t0.z, 'power');
  const s0 = L.island.switchgear[0];
  add('Medium-voltage switchgear', s0.x, 20, s0.z - 10, 'power');
  add('Plant control house (PMS / EMS)', L.bop.control.x, 22, L.bop.control.z, 'bop');
  add('Black-start generator', L.bop.blackstart.x, 18, L.bop.blackstart.z, 'bop');
  if (L.bop.bess.length) {
    const xs = L.bop.bess.map((p) => p.x);
    const zs = L.bop.bess.map((p) => p.z);
    add(`Battery storage · ${L.bop.bessMW} MW / ${L.bop.bessMWh} MWh`, (Math.min(...xs) + Math.max(...xs)) / 2, 18, (Math.min(...zs) + Math.max(...zs)) / 2, 'bop');
  }
  if (L.custSub) add('Customer substation · future utility tie-in', L.custSub.x, 40, L.custSub.z, 'load');
  const lab = SITE_TYPES.find((t) => t.id === cfg.site);
  add(lab ? lab.short : 'Customer load', L.load.cx, cfg.site === 'dc' ? 52 : 40, L.load.cz, 'load');
  return out;
}

function chooseColumns(L, W, n, apron) {
  const { spacing: S, lane: LN } = RULES;
  let best = null;
  for (let cols = 1; cols <= Math.min(n, 18); cols++) {
    const rows = Math.ceil(n / cols);
    if (cols > 1 && Math.ceil(n / (cols - 1)) === rows && cols * rows - n >= rows) continue;
    const pairs = Math.ceil(cols / 2);
    const lastPairW = cols % 2 ? L + LN : 2 * L + LN;
    const width = (pairs - 1) * (2 * L + LN + S) + lastPairW;
    const depth = rows * W + (rows - 1) * S + apron;
    const aspect = width / depth;
    const empties = rows * cols - n;
    let score = Math.abs(Math.log(aspect / 1.35));
    score += (0.5 * empties) / cols;
    if (cols % 2 && cols > 1) score += 0.25;
    if (!best || score < best.score) best = { cols, rows, pairs, width, score };
  }
  return best;
}

function computeLayout(unit, count, cfg, installedMW) {
  const { spacing: S, lane: LN, frontDrive } = RULES;
  const L = unit.lengthFt;
  const W = unit.widthFt;
  const trailers = trailerSpecs(unit);
  const Lk = L - 3; // rear of trailer to kingpin
  // Trailers reverse in from the road, so only a utility strip is needed
  // behind the last row (gas header).
  const apron = S;

  const grid = chooseColumns(L, W, count, apron);
  const { cols, rows, pairs } = grid;
  const pairPitch = 2 * L + LN + S;

  const slots = [];
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const pair = Math.floor(col / 2);
    const left = col % 2 === 0; // left column: unit extends -x from lane, kingpin faces +x
    const px0 = pair * pairPitch;
    const laneX = px0 + L + LN / 2;
    const side = left ? 1 : -1;
    const frontX = left ? px0 + L : px0 + L + LN; // footprint edge on the lane
    const x = frontX - side * (L / 2);
    const z = -(row * (W + S) + W / 2);
    slots.push({ index: i, row, col, pair, side, x, z, laneX, frontX, yaw: left ? 0 : Math.PI });
  }

  const plantX0 = 0;
  const plantX1 = grid.width;
  const depth = rows * W + (rows - 1) * S;
  const plantZ0 = -depth;
  const apronZ = plantZ0 - apron;

  const lanes = [];
  for (let p = 0; p < pairs; p++) {
    const laneX = p * pairPitch + L + LN / 2;
    lanes.push({ x: laneX, z0: apronZ, z1: frontDrive });
  }

  // Power island: transformers + switchgear lineups between plant and load.
  const nT = Math.min(6, Math.max(1, Math.ceil(installedMW / 40)));
  const nS = Math.min(6, Math.max(1, pairs));
  const ix0 = plantX1 + 55;
  const transformers = [];
  const switchgear = [];
  for (let i = 0; i < nT; i++) transformers.push({ x: ix0 + 9, z: -14 - i * 32 });
  for (let i = 0; i < nS; i++) switchgear.push({ x: ix0 + 36, z: -20 - i * 42 });
  const islandDepth = Math.max(nT * 32, nS * 42) + 8;
  const island = { x0: ix0, x1: ix0 + 44, z0: -islandDepth, z1: 4, transformers, switchgear };

  // Balance of plant beside the power island: control house (PMS / EMS),
  // black-start generator and, for data centers, battery storage.
  const isDC = cfg.site === 'dc';
  const bessMW = isDC ? Math.max(1, Math.round(cfg.mw * RULES.bessFrac)) : 0;
  const bessMWh = bessMW * RULES.bessHours;
  const nB = isDC ? Math.ceil(bessMWh / RULES.bessContainerMWh) : 0;
  const bx0 = island.x1 + 26;
  const bCols = nB <= 1 ? 1 : Math.min(4, Math.max(2, Math.ceil(nB / 4)));
  const bRows = nB ? Math.ceil(nB / bCols) : 0;
  const bess = [];
  for (let i = 0; i < nB; i++) {
    const c = i % bCols;
    const r = Math.floor(i / bCols);
    bess.push({ x: bx0 + 4.7 + c * 21, z: -58 - r * 32 });
  }
  const bop = {
    x0: bx0,
    x1: bx0 + Math.max(34, bCols * 21 - 12),
    z0: nB ? -58 - (bRows - 1) * 32 - 12 : -34,
    control: { x: bx0 + 17, z: -6 },
    blackstart: { x: bx0 + 15.5, z: -27 },
    bess,
    bessMW,
    bessMWh,
  };

  // Gas: header runs behind the apron, branches drop down the back gaps.
  const headerZ = apronZ - 14;
  const branchSet = new Set();
  for (let p = 0; p < pairs; p++) {
    const px0 = p * pairPitch;
    branchSet.add(Math.round((px0 - S / 2) * 100) / 100);
    const hasRight = p * 2 + 1 < cols;
    if (hasRight) branchSet.add(Math.round((px0 + 2 * L + LN + S / 2) * 100) / 100);
  }
  const branches = [...branchSet].sort((a, b) => a - b);

  const genPad = { x0: -75, x1: bop.x1 + 35, z0: Math.min(headerZ - 16, bop.z0 - 16), z1: frontDrive };
  const gas = { entry: { x: genPad.x0 - 22, z: headerZ }, skid: { x: -46, z: headerZ }, headerZ, branches };

  const fp = loadFootprint(cfg.site, cfg.mw);
  const plantCZ = (plantZ0 + 0) / 2;
  const lx0 = genPad.x1 + (isDC ? 95 : 75);
  let lcz = Math.min(plantCZ, frontDrive - 30 - fp.sz / 2);
  const load = {
    x0: lx0,
    x1: lx0 + fp.sx,
    z0: lcz - fp.sz / 2,
    z1: lcz + fp.sz / 2,
    cx: lx0 + fp.sx / 2,
    cz: lcz,
    sx: fp.sx,
    sz: fp.sz,
  };
  load.connect = { x: lx0 - 6, z: Math.min(lcz, 0) };
  // customer substation between the plant and the data center
  const custSub = isDC ? { x: lx0 - 46, z: Math.min(lcz, 0) - 38, sx: 56, sz: 48 } : null;

  const sitePad = {
    x0: gas.entry.x,
    x1: load.x1 + 55,
    z0: Math.min(genPad.z0, load.z0 - 45),
    z1: frontDrive + 4,
  };
  const roadZ = sitePad.z1 + 34;
  const collectorZ = 16;

  const cx = (sitePad.x0 + sitePad.x1) / 2;
  const cz = (sitePad.z0 + sitePad.z1) / 2;

  return {
    L,
    W,
    Lk,
    trailers,
    cols,
    rows,
    pairs,
    slots,
    lanes,
    plant: { x0: plantX0, x1: plantX1, z0: plantZ0, z1: 0 },
    apronZ,
    island,
    bop,
    custSub,
    gas,
    collectorZ,
    load,
    genPad,
    sitePad,
    roadZ,
    offset: { x: -cx, z: -cz },
  };
}
