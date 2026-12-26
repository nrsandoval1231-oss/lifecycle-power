# Life Cycle Power · Site Deployment Showpiece

An interactive 3D page for customer meetings. It shows a mobile gas turbine plant
assembling itself on a white, toy-brick style tabletop diorama (or, with
`?look=site`, a West Texas landscape): trucks haul the trailers in, units back
into place, the stacks and inlet houses go up, cable is trenched to the load,
gas comes in, and the customer's load powers on.

All geometry is built in code. The page needs no model, texture or font
downloads and works offline once built.

## Run it

Requires Node.js 18 or newer.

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

## Make the bridge-power video

`?film=1` turns the page into a scripted 90-second explainer: the power gap
(data center build vs. grid connection), what bridge power is, the plant
deploying chapter by chapter with a time-to-power clock, how power flows from
pipeline to data hall, N+1 and battery storage, and the grid arriving while the
bridge fleet rolls on. Every element is driven by one clock, so the recorder
can pose any instant exactly.

```bash
npm run build
npm run film -- --customer "Acme AI" --mw 100 --unit FT8
```

This writes `video/bridge-power.mp4` (with a synthesized score) and
`video/bridge-power-silent.mp4` (for adding your own voiceover or music).
It needs ffmpeg on the PATH and Playwright (`npm i -D playwright` then
`npx playwright install chromium` if it is not installed yet).

| Option | Default | Notes |
|--------|---------|-------|
| `--mw`, `--unit`, `--n1`, `--derate` | 100, FT8, off, off | Plant configuration. The site is always a data center. |
| `--customer`, `--brand` | none, Life Cycle Power | End card text |
| `--fps`, `--width`, `--height` | 30, 1920, 1080 | Output format. Try `--width 1080 --height 1920` only after checking framing. |
| `--workers` | 3 | Parallel browsers. More is faster if you have the cores. |
| `--out` | `video/bridge-power.mp4` | |
| `--swiftshader` | off | Software WebGL, for machines without a GPU (slower) |
| `--keep` | off | Keep the frame images |

The score (`scripts/soundtrack.mjs`) is generated in code from the film's
own timeline marks, so the hits land on the reveals whatever the plant size.
No samples are used, so it is free to use anywhere.

You can preview the film in a browser at `/?film=1` and pose it from the
console with `film.renderAt(seconds)`; `film.marks` lists the scene times.
Timeline, copy and camera moves are in `src/film.js`.

The power-gap chart uses typical U.S. timelines (data center build 18 to
24 months; grid interconnection 4 to 7 years, FTI Consulting). Check them
against your own market before showing the film externally.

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
| `scripts/render-film.mjs`, `scripts/soundtrack.mjs` | Frame-exact MP4 recorder and the synthesized score |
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
