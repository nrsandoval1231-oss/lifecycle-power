# 3D asset pipeline

Blender source for the models in `../models/`, ported from the GridLens experience pipeline. The producer/consumer contract is [CONTRACT.md](CONTRACT.md); dimensions and their sources are in [../SOURCES.md](../SOURCES.md). The Python scripts are the editable source; no `.blend` files are committed.

Requirements: Blender 5.2 or newer (set `BLENDER` if it is not at the default Windows path), Node 24, and network access once for `npx @gltf-transform/cli@4.5.1`. An OptiX GPU is used when present.

Run from the repository root.

```powershell
node bridge-fleet-500/assets/build_assets.mjs                       # everything
node bridge-fleet-500/assets/build_assets.mjs m35.py -- --no-bake   # one script, geometry only
```

Flags after `--`: `--only NAME`, `--no-bake`, `--no-lo`, `--samples N`, `--blend DIR`.

An unknown script name is an error. With `--no-bake` the models and their manifest go to `assets/.unbaked/` (git-ignored), so the shipped, baked files in `models/` are never overwritten.

| Script | Asset |
| --- | --- |
| `smt130.py` | `smt130` (operating state; validates 27.07 m, 5.34 m, 4.30 m) |
| `smt60.py` | `smt60` |
| `m35.py` | `m35` |
| `switchyard.py` | `switchyard` |
| `pad_tile.py` | `pad_tile` |
| `lib.py`, `kit.py` | primitives, bake and export; shared trailer parts |

Each package script also fails the build if the model leaves its footprint, does not stand on grade, or the beacon point touches geometry.

## Stills

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" --background --factory-startup --python-exit-code 1 --python bridge-fleet-500/assets/render_stills.py
```

Writes `../renders/home-yard.png`, `three-projects.png` and `three-sizes.png` at 2560 x 1440. Flags after `--`: `--only NAME`, `--samples N`, `--scale S`, `--out DIR`. Positions come from the page itself through `positions.mjs`. Nothing here is used at runtime.
