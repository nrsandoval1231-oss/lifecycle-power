# Asset contract: Blender pipeline to page

Shared by `assets/*.py` (producer) and `index.html` / `src/` (consumer).

- GLB units are metres, glTF axes (x right, y up, z front). The page works in feet: scale by 3.28084.
- Every package has its origin on grade at the centre of its published footprint. Length runs along z. The turbine's tractor end points to +z.
- `models/manifest.json` has the same shape as the gl3 one: `assets[name]` with `file`, `bytes`, `sha256`, `triangles`, `extents`, `nodes`, `ao`, `contact`. Low tier entries are `<name>_lo`; contact shadows exist only on the full entry.
- Each package is ONE static node so that it can be instanced with one draw per material. Its manifest node entry carries `beacon: [x, y, z]`, the centre of the page's status beacon in metres, clear of the model and above its roof.
- UV0 is the AO atlas. Textures are separate WebP files (AO linear, red channel). Contact image: left is `x0`, top row is `z0`, white is unshadowed.
- Material names are the contract; the page owns the PBR values.

| Asset | Node | Footprint, ft (x by z) | Triangle limit, full / lo |
| --- | --- | --- | --- |
| `m35` | `m35` | 40 x 110 | 50k / 18k |
| `smt130` | `smt130` | 20 x 90 | 42k / 16k |
| `smt60` | `smt60` | 8.5 x 56 | 24k / 9k |
| `switchyard` | `switchyard` | 34 x 22 | 14k / 5k |
| `pad_tile` | `pad_tile` | 20 x 20, top face at y = 0, body below | 200 / 60 |

Materials: `navy` (#001232), `blue` (#1a6fcf), `blue_deep` (#123f93), `white`, `white_dark`, `graphite`, `steel_brushed`, `aluminium`, `rubber`, `concrete`, `aggregate`, `glass`, `louver`, `insulator`, `copper`, `gold` (#fdb918, handrails and small accents only), `rack`, `marking`.

Transfer budget: all full tier files under 3 MB, all lo tier files (with contact shadows) under 1.3 MB.
