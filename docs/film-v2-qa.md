# Bridge Power Film V2 · QA and approval record

**Status** — V2 uses the recovered Derek Take 2 narration and original ElevenLabs score supplied as separate MP3s. Decoded durations are 53.36 and 92.36 seconds. The supplied provenance identified the selected generation and mix cues. The original two Derek video exports were unavailable for independent picture comparison. The checked-in 720p reference uses the repository synth and remains untouched. No new audio was commissioned.

## Timecoded comparison

The scene ranges below describe the change from the checked-in reference. The scored cue sheet and the audio checks are recorded separately below.

| Target | Checked-in reference | V2 source |
| --- | --- | --- |
| 00:00–00:04 | Centered headline crosses the roofline. | High-contrast opening text field and title-safe margin. |
| 00:04–00:13 | Numeric ranges are attributed to an unidentified 2026 FTI source. Axis and labels shrink with width. | Distinct ranges and power-gap band. Source and site applicability are labeled pending verification. Portrait chart reflows independently. |
| 00:13–00:19 | Title appears over the unbuilt layout. Customer demand isn't shown. | Existing title and brand colors, with configuration-derived customer demand. |
| 00:19–00:36 | Intersecting transport sweeps as multiple rigs reverse across the same roads and lanes. | Representative articulated arrival and a cut to the set fleet. The fifth wheel stays coupled to the hero trailer on the approach. This compresses the fleet's off-camera assembly. |
| 00:36–00:46 | Generic assembly clock is easy to read as turnkey time. | Separate prepared-site installation scope, hookup, startup and synchronization cues. The supply and distribution overlay is schematic. |
| 00:43–00:49 | Energization follows deployment time. | Independent startup and energization cues, progressive power indication and roof fan motion. The energization command and score impact are at 46.10. Demand, fleet makeup, installed rating and one-out capacity derive from the active plan. |
| 00:49–01:05 | Power particles directly follow a generic collector to the load. Battery occupies a numbered position in the sequence. | Equipment stages include customer substation and data center separately. Transformers and switchgear are highlighted together at 59.05 while the picture retains their physical order. A parallel battery branch follows the distribution bus. |
| 01:05–01:12 | The reliability card makes an unconditional survival claim. | Identifies nominal or site-rated power with one unit unavailable and flags a shortfall when applicable. Battery power and energy appear as separate units. |
| 01:12–01:25 | Utility construction is followed by reversal of deployment. | Forward editorial beats cover utility, unloading, shutdown, preparation, isolated coupling, coupled convoy and clean-site wide shot. Customer power stays on as the illustration transfers supply. The edit compresses transport and disconnection off camera. |
| 01:25–end | The model remains visible through the end-card wash. | Opaque brand card with white space and legible “Illustrative layout. Not for construction.” The score retains its original resolving tail. |

## Scope of engineering and claims approval

- **FT8 and basis of output.** The LCP fleet page lists 30 MW ISO, 100 ft × 40 ft footprint, 48 hours install and 9,100 Btu/kWh. The configured example calculates five 30 MW packages, 150 MW nominal installed and 120 MW nominal with one unit unavailable for a 100 MW target. LCP should confirm gross versus net delivery, parasitics, inlet conditions and any proposed site-rated output. [LCP fleet specifications](https://lifecyclepower.com/products-services)
- **Grid schedule.** The legacy 18–24 month build and 4–7 year interconnection figures remain illustrative pending the exact source, geographic scope and date. FTI describes queues reaching seven years or longer, but the 18–24 months in that article refers to turbine procurement lead time. This source does not substantiate the paired figures or the claim that either range is typical. Confirm the reported metric and whether the ranges can be compared on one timeline. [FTI Consulting analysis](https://www.fticonsulting.com/insights/articles/hybrid-energy-strategies-data-centers-expose-complex-constraints)
- **Prepared-site schedule.** Confirm fuel, civil works, permitting, electrical readiness, staffing, commissioning scope, and the rule that up to four units start per day. The schedule shown concerns installation on a prepared site. Three days does not describe the entire project.
- **Electrical and mechanical design.** The displayed topology is an illustrative one-line. Confirm equipment ratings and physical routing, grounding/bonding, protection, transformer and breaker placement, site clearances, truck turning envelopes, rigging, coupling geometry and utility transfer. The forward edit shows an outcome without representing a particular live-transfer method.
- **Reliability and storage.** A nominal one-out capacity calculation is not a dynamic response or uptime guarantee. Confirm short-circuit and transient studies, controls, inverter response, state of charge, discharge duration, and response to GPU load swings. The shown 20 MW and 40 MWh at 100 MW demand come from the existing illustrative sizing rule.
- **Brand and production release.** Approve final wordmark, narrator wording and mix, title-safe text, verified citations and any external distribution. The recovered Take 2 wording uses “data center” in the opening, startup and distribution lines.

## Regression and release checks

`npm test` samples rectangular vehicle envelopes at 60 Hz for three film cases. It checks separation between vehicles and against the modeled customer load, customer substation and power island footprints. It also checks the moving hero's fifth-wheel alignment, landing gear before equipment deployment, coupled convoy offsets, forward progress, capacity, electrical graph structure, terminology and the cue-to-deployment clock. Physical swept paths against other site assets, tractor and trailer internal clearances, and the interactive transport animation remain outside this check.

### Scored edit cues

Narration is split between phrases and placed without changing its speed or substituting words. The score starts at the original zero. The mix applies gain automation during dialogue and an extra dip before energization. Original media stays outside Git. Approximate transcription timings depend on how the speech model detects each word. The placements below are from the edit sheet and quiet-boundary measurements.

| Time | Audio | Picture |
| --- | --- | --- |
| 00:00.65 | First audible narration onset by stem waveform | Unpowered data center opening |
| 00:04.40 | Grid connection premise | Power-gap chart begins |
| 00:12.60 | LCP brings the plant to the customer | Bridge power reveal |
| 00:18.40 / 00:20.82 | Wide lead-in / “Mobile gas turbines arrive by truck” | Arrival sequence, with the truck entering as the line continues |
| 00:27.42 | Positioning, stacks and intakes | Hero landing gear, stack motion and staged fleet setup |
| 00:36.15 / 00:37.78 | Electrical connection / fuel preparation | Connection and fuel stages |
| 00:43.25 | “The turbines spin up” sentence begins | Startup ramp |
| 00:46.10 | “And the data center comes to life” and musical accent | Progressive plant energization and building activation |
| 00:49.00 / 00:52.25 | Pipeline / gas conditioning | Pipeline / fuel skid highlights |
| 00:55.70 / 00:59.05 | Generation / switchgear and transformers | Fleet / grouped electrical equipment |
| 01:05.00 / 01:08.30 | Redundancy / batteries | N+1 capacity / parallel battery |
| 01:12.00 | Utility is ready | Utility becomes available |
| 01:15.30 | Just after “transitions to the grid” | Customer utility indication |
| 01:20.00 | Plant moves on | Tractor preparation and convoy sequence |
| 01:25.62 | Closing brand line | Brand card at full opacity, followed by score tail |

Automatic transcription recovered the complete wording from the 92.36-second audio bed. Waveform cross-correlation localized eleven sampled voice passages and the score impact within the 8 kHz comparison resolution of their edited positions. The mixed file measures −19.8 LUFS integrated and −2.2 dBTP. This session used transcription and waveforms for audio QA. Subjective listening on real speakers remains a human review step.

### Observed verification to date

- Production build and all eight source tests passed. The Chromium checks exercised the three baseline interactive configurations through the powered status and dimensioned plan. Desktop and portrait V2 captures covered the editorial beats, and a sampled coupling frame reproduced byte-for-byte after seeking through different states.
- Baseline 100 MW FT8 N+1 arrival envelopes overlapped on 747 samples at 60 Hz under the rectangular test. The V2 representative arrival, coupled road convoy and parked fleet pass the same inter-vehicle envelope check for the three tested configurations. Site furniture, overhangs, undercarriage contact and swept clearances require engineering review.
- The AAC mux path was checked with a silent test fixture outside the repository. The source, main export and scaled companion had identical encoded audio packet hashes. This tests the pipeline. It provides no evidence about the missing narration, score, timing, or wording.
- The chart was clipped in the first 390 × 844 check. The final portrait capture shows both ranges in frame. The film mode no longer adopts the hidden configurator's camera inset. At a simulated 390-pixel-wide 16:9 playback size, primary figures and active callouts remained legible. Landscape playback is better for the smaller supporting copy. A physical handset was unavailable.
- The full 100 MW FT8 N+1 silent workprint contains 2,771 H.264 frames at 1280 × 720 and 30 fps, with a duration of 92.367 seconds. It decoded end to end without errors. Visual review sampled frames across the complete encoded film, inspected tractor release and convoy motion in tighter windows, and checked the end-card hold at 86.33, 88.33 and 91.70 seconds. This workprint has no audio track.

### Scored export verification

- Both H.264 MP4s contain 2,771 frames at a constant 30 fps. The native 1920 × 1080 master is 85.9 MB and the 1280 × 720 review copy is 16.1 MB. Both video tracks run 92.367 seconds and both audio tracks 92.360 seconds, beginning at zero.
- Both exports decoded end to end without errors. The stereo 48 kHz AAC packet payload matches the local mix in both files. A second local mix produced a byte-identical M4A. The silence detector found no gap longer than 200 ms below −55 dB before 91.70 seconds, when the score tails out.
- Visual review covered the complete edit with 119 frames extracted from the encoded master, targeted samples around high-motion events, and independent frame inspection of the scored 720p copy. Spot checks cover articulated backing, tractor release, the cut to the set fleet, startup and transfer, retraction and coupling, the forward convoy, and the clean site and end card. The low-motion scan detected the short synchronization hold before 46.10 and the intended end-card hold. The gallery compares 12 beats against the checked-in reference and includes a phone-width sheet.
