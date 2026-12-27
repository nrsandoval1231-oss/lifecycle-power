# Life Cycle Power · Site Deployment Showpiece

An interactive 3D page for customer meetings. It shows a mobile gas turbine plant
assembling itself on a white, toy-brick style tabletop diorama (or, with
`?look=site`, a West Texas landscape): trucks haul the trailers in, units back
into place, the stacks and inlet houses go up, cable is trenched to the load,
gas comes in, and the customer's load powers on.

All geometry is built in code. The page needs no model, texture or font
downloads and works offline once built.

## Run it

Requires Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev        # live preview at http://localhost:5173
```

## Build it

```bash
npm run build      # writes a static site to dist/
npm run preview    # optional: serve dist/ locally to check it
```

Copy the contents of `dist/` to any static host (S3, Netlify, SharePoint,
an intranet folder). Asset paths are relative, so it also works from a
sub-folder. Opening `dist/index.html` straight from disk is blocked by most
browsers (they refuse ES modules over `file://`), so serve it from a host, or
run `npm run preview` on the laptop before the meeting.

## Edit the unit catalog

Every unit lives in **`src/units.js`**. Each entry looks like this:

```js
{
  id: 'FT8',            // short code used in the picker and in links (?unit=FT8)
  name: 'FT8',
  mw: 30,               // ISO output per unit, MW
  lengthFt: 100,        // footprint length, ft
  widthFt: 40,          // footprint width, ft (includes aux trailers)
  installHours: 48,     // hours to install one unit (use the longest value of a range)
  installLabel: '48 hours',
  heatRate: 9100,       // Btu/kWh
  auxTrailers: [        // optional separate trailers that ship with the unit
    { label: 'Control house trailer', kind: 'control', lengthFrac: 0.55 },
    { label: 'Auxiliary skid trailer', kind: 'aux', lengthFrac: 0.72 },
  ],
}
```

Change a number, save, and the 3D model, layout and totals all update. The
models are generated from the footprint at true scale (1 unit = 1 ft), so a new
unit needs no 3D modelling. `kind` is `control` (a control-house box) or `aux`
(tanks and coolers). `lengthFrac` is the aux trailer's length as a fraction of
the unit length.

Output, footprint, install time and heat rate follow Life Cycle Power's
published fleet page (lifecyclepower.com/products-services, read December 2026).
The D35 entry is the 35 MW package shown in the DT35 photos; confirm the naming
before using it with a customer.

## Build a customer link

Every setting is stored in the address bar, so you can configure the page, copy
the URL and send it. You can also type a link by hand:

```
https://your-host/lcp/?customer=Acme&site=Odessa+Campus&mw=40&unit=SMT130&n1=1&type=dc
```

| Parameter  | Meaning                                  | Values                                    |
|------------|------------------------------------------|-------------------------------------------|
| `customer` | Customer name in the header              | any text (use `+` or `%20` for spaces)    |
| `site`     | Site name in the header                  | any text                                  |
| `mw`       | Target load                              | 5 – 150                                   |
| `unit`     | Unit type                                | `NG2.5`, `SMT60`, `SMT130`, `M16`, `FT8`, `J35` |
| `n1`       | Redundancy                               | `1` = N+1, `0` = N                        |
| `type`     | Site type (customer load)                | `dc` data center, `frac` well pad, `mid` compressor station, `sub` substation |
| `derate`   | West Texas summer derate (−20% output)   | `1` on, `0` off                           |
| `brand`    | Replaces "Life Cycle Power" in the header | any text (optional)                      |
| `look`     | Visual style                             | omit for the white studio diorama (default); `site` for the West Texas landscape |

The customer and site names can also be edited by clicking them in the header.
Edits are written back into the URL as you type.

## Using it in a meeting

- **Deploy** plays the 25–35 second sequence. Drag the timeline to scrub, or use
  **Replay** and **Skip to end**. Space plays and pauses.
- Drag on the scene at any time to take the camera; it returns to a slow orbit
  after 30 seconds without input. One finger rotates, two fingers pinch-zoom and
  pan. In the plan view one finger pans.
- Tap a unit to lift it into an exploded view with labelled components and a
  spec card. Tap it again, tap empty ground, or press Esc to put it back.
- **Labels** (L) names each piece of equipment once it has landed: turbine
  units, gas tap and fuel gas conditioning, step-up transformers, switchgear,
  control house, black-start generator, battery storage, the customer
  substation (where the utility line will later tie in) and the load. Labels
  start on for laptops and off for phones.
- **Flow** (F) animates gas in and power out. **Top view** (T) shows a
  dimensioned plan. **Screenshot** saves a PNG with the customer, the
  configuration and the disclaimer printed on it.
- The panel button (H) hides the configurator for a clean full-screen view. On a
  phone the configurator is a bottom sheet: swipe it up for the controls.

## Render Bridge Power Film V2

The film uses the deterministic `window.film.renderAt(seconds)` interface.
The release configuration is 100 MW, FT8, N+1 and no summer derating.
`src/film-v2-cues.json` contains the picture cues for the recovered Derek
Take 2 stem and original ElevenLabs score. The mix script verifies both source
files by SHA-256. It positions narration phrases at their original speed,
preserves the score timing, and applies gain automation for intelligibility
and the energization beat. See [the QA record](docs/film-v2-qa.md) for timing.

Requires Node 20.19+ or 22.12+, npm, ffmpeg, ffprobe and Playwright with Chromium.

```bash
npm install
npm install --no-save --package-lock=false playwright
npx playwright install chromium
npm test
npm run build
node scripts/mix-film-v2.mjs \
  /absolute/path/to/LCP-Derek-Take-2-Narration.mp3 \
  /absolute/path/to/LCP-Original-ElevenLabs-Score.mp3 \
  /absolute/path/to/LCP-V2-mix.m4a
npm run film -- --mw 100 --unit FT8 --n1 --fps 30 --width 1920 --height 1080 \
  --master-audio /absolute/path/to/LCP-V2-mix.m4a \
  --cue-sheet src/film-v2-cues.json \
  --out video/bridge-power-v2.mp4 --mobile-out video/bridge-power-v2-720p.mp4
```

The recorder takes the first audio track from the mixed M4A and copies its
AAC packets into both exports. Add `--swiftshader` when rendering without a
GPU. For a different master, supply its reviewed cue sheet in seconds from
its start. The recorder uses the master track length for the ending.
Pass `--silent` by itself for an unscored workprint, optionally with a cue
sheet. Save approved audio outside Git.

| Option | Default | Notes |
|--------|---------|-------|
| `--mw`, `--unit`, `--n1`, `--derate` | 100, FT8, N+1 enabled, derate off | Film site is a data center. Use `--n1 0` for an N-only configuration. |
| `--customer`, `--brand` | None, Life Cycle Power | End card text |
| `--fps`, `--width`, `--height` | 30, 1920, 1080 | Dimensions must be even. The master composition targets 16:9. |
| `--workers` | 3 | Parallel capture browsers |
| `--swiftshader` | Off | Software WebGL for computers without a GPU |
| `--keep` | Off | Keep this run's uniquely named frame directory |
| `--silent` | Off | Export a workprint without audio |

Use `LCP_CHROMIUM` to select an installed Chromium binary if needed. The
checked-in `video/bridge-power-720p.mp4` remains the original synthesized
reference. It contains neither approved Derek narration nor the approved score.
See [the V2 QA and approval notes](docs/film-v2-qa.md).

## How the numbers are calculated

- **Units**: target MW ÷ site-rated unit output, rounded up, plus one for N+1.
  The West Texas summer toggle cuts unit output by 20%.
- **Installed MW**: units × site-rated output.
- **Firm MW (N-1)**: installed capacity with the largest unit out of service. It
  turns amber when it falls below the target, which is the gap N+1 closes.
- **Pad area**: the generation pad (units, fire lanes, gas header, switchgear,
  transformers, control house, black-start generator, battery storage,
  perimeter drive). The customer load and its substation are not counted.
- **Battery storage (data centers only)**: 20% of the target load for 2 hours,
  in 5 MWh containers. Industry guidance for riding through GPU load swings and
  block loads is about 15–25% of peak load; change `bessFrac`, `bessHours` and
  `bessContainerMWh` in `src/plan.js` to match a real proposal.
- **Time to power**: units are worked in parallel, but crews start at most 4 per
  day. Time = (⌈units ÷ 4⌉ − 1) days + the longest install time.

Layout rules are in `src/plan.js`: 30 ft between units, 40 ft fire lanes, and
columns of units facing a shared lane.

## Project map

| File | What it does |
|------|--------------|
| `src/units.js` | Unit catalog (edit this) |
| `src/plan.js` | Sizing math, layout rules, pad geometry |
| `src/sequence.js` | Deploy timeline, truck routes, event schedule |
| `src/models/*.js` | Procedural turbine packages, trucks, skids and customer loads |
| `src/models/livery.js` | The blue Life Cycle Power trailer wrap, drawn in code |
| `src/plant.js` | Instanced fleet: every repeated part costs one draw call |
| `src/networks.js` | Gas piping, cable trenches, flow particles |
| `src/look.js` | Visual style switch (studio diorama or West Texas site) and the studio palette |
| `src/world.js` | Studio floor and lighting, or terrain, sky, sun, road and scenery |
| `src/camera.js` | Choreographed camera, orbit controls, plan view |
| `src/film.js` | The `?film=1` explainer: timeline, overlays, camera shots, utility line |
| `src/film-timeline.js`, `scripts/render-film.mjs` | Cue validation, deterministic capture and approved audio mux |
| `scripts/soundtrack.mjs` | Legacy synthesized reference score generator |
| `src/ui.js`, `src/style.css` | Configurator, timeline, cards, URL state |

## Performance notes

Repeated parts are GPU-instanced, so 3 units and 100 units cost about the same
number of draw calls. Pixel ratio is capped at 2 and steps down automatically if
the frame rate drops below about 40 fps. Shadows are only re-rendered when
something moves. Rendering pauses while the tab is hidden.

*Illustrative layout. Not for construction.*

## Builder handoff

[STATE.md](STATE.md) · [MISSION.md](MISSION.md) · [AGENTS.md](AGENTS.md) · [CLAUDE.md](CLAUDE.md) · [MEMORY.md](MEMORY.md)

[README.md](README.md) · [AGENTS.md](AGENTS.md)
