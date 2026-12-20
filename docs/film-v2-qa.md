# Bridge Power Film V2 · QA and approval record

**Status** — Source work in review. The approved Derek Take 2 assets are required to verify and release a scored 1080p master or scored 720p companion. The only tracked MP4 is the original 720p reference using the repository synth. Both Derek cuts, the approved narration and the ElevenLabs score were unavailable in the checked workspace, GitHub refs/releases and targeted connected searches. No new audio was commissioned.

## Timecoded comparison

The times below are editorial targets from the V2 brief. They do not identify the position of words or musical accents in Derek Take 2. This must be verified against the master before release.

| Target | Checked-in reference | V2 source |
| --- | --- | --- |
| 00:00–00:04 | Centered headline crosses the roofline. | High-contrast opening text field and title-safe margin. |
| 00:04–00:13 | Numeric ranges are attributed to an unidentified 2026 FTI source. Axis and labels shrink with width. | Distinct ranges and power-gap band. Source and site applicability are labeled pending verification. Portrait chart reflows independently. |
| 00:13–00:19 | Title appears over the unbuilt layout. Customer demand isn't shown. | Existing title and brand colors, with configuration-derived customer demand. |
| 00:19–00:36 | Intersecting transport sweeps as multiple rigs reverse across the same roads and lanes. | Representative articulated arrival and a cut to the set fleet. The fifth wheel stays coupled to the hero trailer on the approach. This compresses the fleet's off-camera assembly. |
| 00:36–00:46 | Generic assembly clock is easy to read as turnkey time. | Separate prepared-site installation scope, hookup, startup and synchronization cues. The supply and distribution overlay is schematic. |
| 00:43–00:49 | Energization follows deployment time. | Independent hero cue, progressive power indication and roof fan motion. Demand, fleet makeup, installed rating and one-out capacity derive from the active plan. Impact alignment awaits the approved score. |
| 00:49–01:05 | Power particles directly follow a generic collector to the load. Battery occupies a numbered position in the sequence. | Equipment stages include customer substation and data center separately. A parallel battery branch follows the distribution bus. GPU transient claims are excluded from the explainer copy. |
| 01:05–01:12 | The reliability card makes an unconditional survival claim. | Identifies nominal or site-rated power with one unit unavailable and flags a shortfall when applicable. Battery power and energy appear as separate units. |
| 01:12–01:25 | Utility construction is followed by reversal of deployment. | Forward editorial beats cover utility, unloading, shutdown, preparation, isolated coupling, coupled convoy and clean-site wide shot. Customer power stays on as the illustration transfers supply. The edit compresses transport and disconnection off camera. |
| 01:25–end | The model remains visible through the end-card wash. | Opaque brand card with white space and legible “Illustrative layout. Not for construction.” Approved score resolution remains to be reviewed. |

## Scope of engineering and claims approval

- **FT8 and basis of output.** The LCP fleet page lists 30 MW ISO, 100 ft × 40 ft footprint, 48 hours install and 9,100 Btu/kWh. The configured example calculates five 30 MW packages, 150 MW nominal installed and 120 MW nominal with one unit unavailable for a 100 MW target. LCP should confirm gross versus net delivery, parasitics, inlet conditions and any proposed site-rated output. [LCP fleet specifications](https://lifecyclepower.com/products-services)
- **Grid schedule.** The legacy 18–24 month build and 4–7 year interconnection figures remain illustrative pending the exact source, geographic scope and date. FTI describes queues reaching seven years or longer, but the 18–24 months in that article refers to turbine procurement lead time. This source does not substantiate the paired figures or the claim that either range is typical. Confirm the reported metric and whether the ranges can be compared on one timeline. [FTI Consulting analysis](https://www.fticonsulting.com/insights/articles/hybrid-energy-strategies-data-centers-expose-complex-constraints)
- **Prepared-site schedule.** Confirm fuel, civil works, permitting, electrical readiness, staffing, commissioning scope, and the rule that up to four units start per day. The schedule shown concerns installation on a prepared site. Three days does not describe the entire project.
- **Electrical and mechanical design.** The displayed topology is an illustrative one-line. Confirm equipment ratings and physical routing, grounding/bonding, protection, transformer and breaker placement, site clearances, truck turning envelopes, rigging, coupling geometry and utility transfer. The forward edit shows an outcome without representing a particular live-transfer method.
- **Reliability and storage.** A nominal one-out capacity calculation is not a dynamic response or uptime guarantee. Confirm short-circuit and transient studies, controls, inverter response, state of charge, discharge duration, and response to GPU load swings. The shown 20 MW and 40 MWh at 100 MW demand come from the existing illustrative sizing rule.
- **Brand and production release.** Approve final wordmark, narrator wording and mix, title-safe text, verified citations and any external distribution. If the approved mixed track contains the terminology the brief asks to remove, obtain an approved corrected line or revised authorized master and suitable stems. A visual edit cannot change words in the master.

## Regression and release checks

`npm test` samples inter-vehicle plan-view footprint intersections at 60 Hz for the three film cases and checks coupled convoy offsets, direction of travel, capacity and electrical graph structure, fixed term usage, and the cue-to-deployment clock. The vehicle check uses rectangular envelopes. It does not certify the physical swept path against all site assets, the tractor and trailer's internal articulation clearances, or the untouched interactive transport animation.

Confirm the duration, entire audible mix and words, video frame rate, all cuts, motion and camera clearances, and the complete clip at phone and desktop size using the scored export. Check the supplied master for any legacy language or numerical claims before locking cues.

### Observed verification to date

- Production build and all seven source tests passed. The Chromium checks exercised the three baseline interactive configurations through the powered status and dimensioned plan. Desktop and portrait V2 captures covered the editorial beats, and a sampled coupling frame reproduced byte-for-byte after seeking through different states.
- Baseline 100 MW FT8 N+1 arrival envelopes overlapped on 747 samples at 60 Hz under the rectangular test. The V2 representative arrival, coupled road convoy and parked fleet pass the same inter-vehicle envelope check for the three tested configurations. Site furniture, overhangs, undercarriage contact and swept clearances require engineering review.
- The AAC mux path was checked with a silent test fixture outside the repository. The source, main export and scaled companion had identical encoded audio packet hashes. This tests the pipeline. It provides no evidence about the missing narration, score, timing, or wording.
- The chart was clipped in the first 390 × 844 check. The final portrait capture shows both ranges in frame. At a simulated 390-pixel-wide 16:9 playback size, the primary figures remained legible and the supporting copy was easier to read at landscape size. Phone playback with the approved mix remains a release check.
- The full 100 MW FT8 N+1 silent workprint contains 2,771 H.264 frames at 1280 × 720 and 30 fps, with a duration of 92.367 seconds. It decoded end to end without errors. Visual review sampled frames across the complete encoded film, inspected tractor release and convoy motion in tighter windows, and checked the end-card hold at 86.33, 88.33 and 91.70 seconds. This workprint has no audio track.
