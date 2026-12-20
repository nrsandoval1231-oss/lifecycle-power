// ---------------------------------------------------------------------------
// UNIT CATALOG
// Edit this file to change the fleet shown in the configurator.
//
//   id            Short code shown in the picker and used in links (?unit=FT8)
//   name          Display name
//   mw            ISO-rated output per unit, MW
//   lengthFt      Package footprint length (along the trailer), feet
//   widthFt       Package footprint width, feet (includes any auxiliary trailers)
//   installHours  Hours to install one unit (use the longest value of a range)
//   installLabel  How the install time is shown on the spec card
//   heatRate      Full-load heat rate, Btu/kWh (LHV)
//   auxTrailers   Optional list of separate auxiliary trailers that ship with
//                 the unit. They are placed side by side with the main
//                 turbine trailer inside the footprint above.
//
// Figures follow Life Cycle Power's published fleet page
// (lifecyclepower.com/products-services, read December 2026).
//
// Geometry is generated from these numbers at true scale (1 unit = 1 ft), so a
// new entry needs no modelling work. Keep ids free of spaces.
// ---------------------------------------------------------------------------

export const UNITS = [
  {
    id: 'NG2.5',
    name: 'NG2.5',
    mw: 1.9,
    lengthFt: 40,
    widthFt: 8,
    installHours: 4,
    installLabel: '4 hours',
    heatRate: 9950,
    auxTrailers: [],
  },
  {
    id: 'SMT60',
    name: 'SMT60',
    mw: 5.7,
    lengthFt: 56,
    widthFt: 8.5,
    installHours: 4,
    installLabel: '4 hours',
    heatRate: 10830,
    auxTrailers: [],
  },
  {
    id: 'SMT130',
    name: 'SMT130',
    mw: 16,
    lengthFt: 90,
    widthFt: 20,
    installHours: 24,
    installLabel: '24 hours (no crane)',
    heatRate: 10000,
    auxTrailers: [{ label: 'Auxiliary & control trailer', kind: 'aux', lengthFrac: 0.62 }],
  },
  {
    id: 'M16',
    name: 'M16',
    mw: 16.5,
    lengthFt: 85,
    widthFt: 37,
    installHours: 24,
    installLabel: '24 hours',
    heatRate: 9523,
    auxTrailers: [
      { label: 'Control house trailer', kind: 'control', lengthFrac: 0.6 },
      { label: 'Auxiliary skid trailer', kind: 'aux', lengthFrac: 0.7 },
    ],
  },
  {
    id: 'FT8',
    name: 'FT8',
    mw: 30,
    lengthFt: 100,
    widthFt: 40,
    installHours: 48,
    installLabel: '48 hours',
    heatRate: 9100,
    auxTrailers: [
      { label: 'Control house trailer', kind: 'control', lengthFrac: 0.55 },
      { label: 'Auxiliary skid trailer', kind: 'aux', lengthFrac: 0.72 },
    ],
  },
  {
    id: 'J35',
    name: 'J35',
    mw: 35,
    lengthFt: 110,
    widthFt: 40,
    installHours: 24,
    installLabel: '24 hours (with crane)',
    heatRate: 9100,
    auxTrailers: [
      { label: 'Control house trailer', kind: 'control', lengthFrac: 0.55 },
      { label: 'Auxiliary skid trailer', kind: 'aux', lengthFrac: 0.72 },
    ],
  },
  {
    // The 35 MW package in Life Cycle Power's DT35 photos. The fleet page
    // lists it as D35; confirm the naming before showing it to customers.
    id: 'D35',
    name: 'D35',
    mw: 35,
    lengthFt: 110,
    widthFt: 40,
    installHours: 12,
    installLabel: '12 hours',
    heatRate: 8709,
    auxTrailers: [
      { label: 'Control house trailer', kind: 'control', lengthFrac: 0.55 },
      { label: 'Auxiliary skid trailer', kind: 'aux', lengthFrac: 0.72 },
    ],
  },
];

export const DEFAULT_UNIT = 'SMT130';

export function getUnit(id) {
  return UNITS.find((u) => u.id.toLowerCase() === String(id || '').toLowerCase()) || UNITS.find((u) => u.id === DEFAULT_UNIT);
}
