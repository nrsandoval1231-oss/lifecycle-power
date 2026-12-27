# Model sources and estimates

The 3D models are original geometry, built by the Python scripts in `assets/`. They show proportion and arrangement, not engineering detail, and carry no equipment maker's name or logo. The three packages carry Life Cycle Power's own wrap, logo and lettering, approved by Life Cycle Power. No confidential document was used and none is stored here.

## Published

From <https://lifecyclepower.com/products-services> (read December 2026):

| Package | Footprint | Rating | Note on the page |
| --- | --- | --- | --- |
| SMT60 | 56 x 8.5 ft | 5.7 MW | 4 hr install |
| SMT130 | 90 x 20 ft | 16 MW | 24 hr install, no crane |
| M35 | 110 x 40 ft | 35 MW | 24 hr install, no crane |

That page gives no component layout.

## Pictures supplied by Life Cycle Power

One picture of an SMT60 (front three-quarter, low viewpoint) and one of an SMT130 set (raised view from the inlet side). The pictures are not in this repository. Where they differ from the brochure-based arrangement used earlier, the pictures win. Every position and size read from them is an estimate from a single view; the sides, ends and roofs they do not show are inferred.

### SMT130

Outline dimensions are those of the GridLens SMT130 contract, which takes them from Life Cycle Power's public SMT130 data sheet and a public Solar Turbines mobile turbomachinery brochure (neither was re-read for this work): joined trailers 27.07 m long, width with the air inlet module 5.34 m, trailer width 3.05 m, inlet module 4.50 x 2.29 m, bodies never above 4.30 m. `assets/smt130.py` fails the build if the length, width or body height drifts, or if the exhaust duct rises above 7.30 m.

From the picture: the exhaust duct lying along the turbine trailer roof (collar, segmented elbow, horizontal run on feet, upward rectangular outlet), the ribbed inlet module with pointed hoods on four legs, the raised roof section by the coupling, the red cabinet, end platform and steep stair, the side stair and landing, the pale panel, the jacks under the generator trailer, the clear air under the navy end with a dark ledge and one raked skirt behind it, the generator trailer skirts and its three axles. The equipment graphics on the sides follow the arrangement in the picture.

Estimates: the duct's height (7.25 m at the outlet flange) and section, all feature positions and heights, the turbine trailer's wheels and everything on the side away from the inlet.

### SMT60

From the picture: one flat-sided box over the whole 56 x 8.5 ft trailer with a stepped lower edge at the gooseneck; the front door, ladder, control panel, junction box, floodlight, the beacon (orange-red cone on top, wire cage hanging below, pale bracket) and whip antennas; the order of louvre plates, doors, high louvre, louvre bank, mesh intakes and rear louvres; the gooseneck underframe, fan grille, two jacks on square plates, skirt and five close axles.

The picture does not show where the exhaust leaves the unit, so no stack or silencer is modelled. Estimates: every size and position (roof 4.27 m), the cable runs (moved clear of the lettering), the far side (a repeat of the pictured side), the rear end and the roof.

### M35

Life Cycle Power publishes no layout. The arrangement is modelled on the public 34 MW two-trailer class, read from GE Vernova's TM2500 DLE brochure: <https://gevernova.com/content/dam/gepower-new/global/en_US/downloads/gas-new-site/resources/GEA31885B-TM2500DLE-brochure.pdf>. It shows turbine and generator trailers with a top-mounted inlet filter and exhaust silencer, a turbine ventilation fan, an auxiliary skid and control panel platform, and a separate control house trailer. This is not a statement of which turbine the M35 uses.

No picture of this unit was supplied, so its shape remains an estimate. Its wrap is made to match the other two. Estimates: everything except the 110 x 40 ft outline, including the auxiliary skid trailer with its two lube oil coolers and tanks, the cable trays and pipe runs, and all heights (silencer outlet about 10.9 m).

### Switchyard and pad tile

Entirely estimates: a generic step-up transformer, breaker and two bus gantries on a 34 x 22 ft pad, and a 20 x 20 ft concrete tile. They show that power leaves through a switchyard; they are not a design.

## Livery and wraps

Life Cycle Power colours: navy `#001232`, blue `#1a6fcf` and `#123f93`, gold `#fdb918` for small accents, white, brushed steel, and red for the SMT130 end cabinet.

The wraps are drawn by `assets/wrap_art.py` as clean artwork in the style of the pictured units; no part of either picture is copied or traced into a file. The emblem, the wordmark and all lettering are redrawn as vector shapes in `assets/wrap_glyphs.py`. No font file or third-party font is used, so the letterforms only approximate the originals (for example, the turbine trailer's web address is in capitals). Phone numbers and the small paragraph text are left out. The equipment graphics are simplified drawings of a generator, coupling and turbine casing with smooth shading, not the originals; their internal detail is invented.
