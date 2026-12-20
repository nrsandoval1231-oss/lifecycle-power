// Editorial cue positions based on the V2 brief. A recorder can supply
// measured cues from the approved master through its cue-sheet option.
export const FILM_CUES = Object.freeze({
  gap: 4.4,
  bridge: 12.6,
  deploy: 18.4,
  setFleet: 32.4,
  connect: 36,
  start: 43.5,
  synchronize: 45.2,
  energize: 46.7,
  powered: 47.7,
  flow: 49,
  reliability: 65,
  battery: 68.3,
  utility: 72,
  gridOn: 75.3,
  unload: 76,
  shutdown: 77.3,
  disconnect: 78.1,
  prepare: 79.4,
  convoy: 82.5,
  clear: 84.5,
  endCard: 85,
  duration: 92.35,
});

export function filmCues(overrides = {}) {
  const keys = Object.keys(FILM_CUES);
  if (!overrides || typeof overrides !== 'object' || Array.isArray(overrides)) {
    throw new Error('Film cue sheet must be an object of cue names and seconds.');
  }
  for (const key of Object.keys(overrides)) {
    if (!keys.includes(key)) throw new Error(`Unknown film cue: ${key}`);
  }
  const cues = { ...FILM_CUES, ...overrides };
  let previous = 0;
  for (const key of keys) {
    const next = cues[key];
    if (!Number.isFinite(next) || next <= previous) throw new Error(`Film cue ${key} must follow the preceding cue.`);
    previous = next;
  }
  return Object.freeze(cues);
}

// Warm-up, synchronization and energization each use their own editorial cue.
// Sequence time remains monotonic, including after the handoff to the utility.
export function deploymentTime(t, seq, cue) {
  const T = seq.T;
  const points = [
    [cue.deploy, 0], [cue.setFleet, T.skids[0] - 0.5], [cue.connect, T.skids[0]], [cue.start, T.spool[0]],
    [cue.synchronize, T.spool[1]], [cue.energize, T.load[0]],
    [cue.powered, T.load[1]], [cue.flow, T.end],
  ];
  if (t <= cue.deploy) return 0;
  for (let i = 1; i < points.length; i++) {
    const [b, y] = points[i];
    if (t <= b) {
      const [a, x] = points[i - 1];
      return x + (y - x) * ((t - a) / (b - a));
    }
  }
  return T.end;
}

export function filmCapacity(plan) {
  const fmt = (n) => String(Number(n.toFixed(2)));
  const basis = plan.cfg.derate ? 'site-rated' : 'nominal';
  return {
    demand: fmt(plan.cfg.mw),
    fleet: `${plan.count} × ${fmt(plan.unitMW)}`,
    installed: fmt(plan.installedMW),
    remaining: fmt(plan.firmMW),
    basis,
    reliabilityTitle: plan.cfg.n1 ? 'N+1 capacity' : 'Capacity with one unit out',
    reliabilityLine: `${fmt(plan.firmMW)} MW ${basis} with one unit unavailable. ${plan.firmShort
      ? `Below the ${fmt(plan.cfg.mw)} MW target.`
      : `Illustrative demand is ${fmt(plan.cfg.mw)} MW.`}`,
  };
}
