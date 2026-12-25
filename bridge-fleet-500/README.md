# Bridge Fleet 500

An interactive 3D fleet planner: a 500 MW fleet of 27 mobile turbine packages,
dealt from a home yard to up to five project pads.

The page runs from any static host, with no build step and no CDN for code. It
must be served over HTTP (`file://` will not load the modules or models):

    python -m http.server 8000    # then open http://localhost:8000/

| Path | What it is |
| --- | --- |
| `index.html` | state, calculation, DOM UI, tour, `selfCheck()` |
| `src/scene.js` | the 3D view: instancing, camera, labels, picking, tiers |
| `src/materials.js`, `environment.js`, `assets.js` | palette, studio lighting, model loading |
| `models/` | GLB packages, maps and `manifest.json`, built by `assets/` |
| `assets/` | Blender pipeline; `CONTRACT.md` is its interface to the page |
| `vendor/` | bundled three.js and meshopt decoder, with licences |
| `tools/` | vendor bundling and the browser check |

The three packages carry the trailer wrap: faces with material `wrap` take their
colour from the image named by the manifest entry's `wrap`, mapped by UV1. A
package without one, or whose image fails to load, still draws, in plain white.
Bare steel reflects its own, higher-contrast sky, so that it reads as metal.

## Quality tiers

Phones (narrow or coarse-pointer) load the `_lo` models. Elsewhere the full tier
loads; if the view cannot hold 30 fps the pixel ratio drops first, then the page
swaps to `_lo` without a reload. `?tier=lo` or `?tier=high` forces one.

## Tools

    cd tools
    npm install
    npm run vendor    # rebuild vendor/three.bundle.js
    npm run check     # needs installed Google Chrome; --shots DIR keeps screenshots, --only NAME,NAME runs some parts
