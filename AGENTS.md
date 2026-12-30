# Notes for coding agents

When stuck, uncertain, or recovering from context loss, reread the canonical PRD (or the governing mission or specification if no PRD exists), confirm the intended outcome and acceptance criteria, then continue within the approved scope.

A 3D sales showpiece for Life Cycle Power (mobile gas turbine bridge power).
The page shows a turbine plant assembling itself on a customer site, and
`?film=1` turns it into a scripted explainer video. The README is the user
guide. This file is the handoff for whoever works on it next.

## Stack and commands
- Vite + Three.js (r0.187), plain JavaScript, no framework. All geometry is
  procedural (no model or image files), so it works offline.
- `npm install`, `npm run dev`, `node --test`, `npm run build` (static `dist/`), `npm run preview`.
- `npm run film -- [options]` renders `video/bridge-power.mp4` frame by frame
  (needs `npm run build` first, ffmpeg on PATH and Playwright). Add
  `--swiftshader` on machines without a GPU. Takes about 13 minutes on 4 CPUs.
- Run the regression suite with node --test. Check changes by building, then loading the page with
  Playwright and taking screenshots. Use the three reference configs:
  `?mw=5&unit=NG2.5`, `?mw=40&unit=SMT130&n1=1&type=dc`,
  `?mw=150&unit=FT8&derate=1&type=dc`. For film mode, call
  `window.film.renderAt(t)` at times from `window.film.marks`.

## Architecture
- Everything is driven by one deterministic timeline (`src/sequence.js`,
  phases `seq.T`: haul0, skids, gasBuild, trench, gas, spool, load, end).
  Rendering any instant must not depend on earlier frames.
- `src/plan.js`: sizing math, layout and callout labels. `src/units.js`: the unit catalog.
- `src/plant.js`: instanced meshes, one InstancedMesh per component. A hidden
  instance has a zero-scale matrix.
- `src/models/`: procedural trailers, trucks and skids. `livery.js` draws the
  blue LCP trailer wrap on a canvas.
- `src/look.js`: `studio` (white diorama, the default) or `?look=site`
  (West Texas terrain).
- `src/camera.js`: Hermite camera choreography, then OrbitControls.
- `src/film.js`: the explainer. One `renderAt(t)` poses the camera, the
  scene and the DOM overlays (`#film .f-*`, styled at the end of
  `src/style.css`, sized in 1/1920 of the viewport width). In film mode
  there is no requestAnimationFrame loop.
- `scripts/render-film.mjs` is the recorder. `scripts/soundtrack.mjs` is
  the score, synthesized from `film.marks`.

## Facts and assumptions (check with the user before changing)
- Unit specs come from lifecyclepower.com/products-services (read December 2026).
- The D35 is assumed to be the Dynamis DT35 in the photos. Its naming is unconfirmed.
- Data center battery storage is sized at 20% of load for 2 hours. This is
  a rule of thumb, not an LCP standard.
- The power-gap chart cites FTI Consulting: grid connection takes 4–7 years,
  against an 18–24 month data center build.
- The logo and wordmark on the trailers are approximations drawn in code.
- Keep the footer and end-card disclaimer: "Illustrative layout. Not for construction."

## Open ideas
- A voiceover for the film was offered but not made. Sending the script to
  a text-to-speech service needs the user's approval.
- The film has only been framed for 16:9. A 9:16 vertical cut would need
  new camera shots and overlay layout.
