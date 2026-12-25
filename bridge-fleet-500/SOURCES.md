# Model sources and estimates

The 3D models are original geometry, built by the Python scripts in `assets/`. They show proportion and arrangement, not engineering detail, and carry no maker name or logo. No confidential document was used and none is stored here.

## Published

From <https://lifecyclepower.com/products-services> (read December 2026):

| Package | Footprint | Rating | Note on the page |
| --- | --- | --- | --- |
| SMT60 | 56 x 8.5 ft | 5.7 MW | 4 hr install |
| SMT130 | 90 x 20 ft | 16 MW | 24 hr install, no crane |
| M35 | 110 x 40 ft | 35 MW | 24 hr install, no crane |

That page gives no component layout.

### SMT130

Dimensions and component order are those of the GridLens SMT130 contract, which takes them from Life Cycle Power's public SMT130 data sheet and a public Solar Turbines mobile turbomachinery brochure (neither was re-read for this work): joined trailer bodies 27.07 m, width with the air inlet module 5.34 m, installed height 4.27 m and never above 4.30 m, trailer width 3.05 m, inlet module 4.50 x 2.29 m. `assets/smt130.py` fails the build if the length, width or height drifts.

Estimates: component positions along each trailer, deck and shaft heights, the exhaust duct seen through the roof opening, roof vents, jack stroke, the end ladder.

### SMT60

Arrangement read from Solar Turbines' public Taurus 60 Mobile Power Unit brochure (2002), hosted by a distributor: <https://www.globalpwr.com/wp-content/uploads/cut-sheets/gps-taurus60-mobile-power-unit.pdf>. It shows the generator module on one trailer 8 ft 6 in wide, with the exhaust silencer and stack on the gooseneck, the turbine inlet air filter on the enclosure roof, an oil mist eliminator, an access platform and three axles, and gives heights of roughly 14 ft to the enclosure and 24 to 25 ft to the top of the stack. The brochure rates that unit 5.5 MW; it is used for arrangement only.

Estimates: every component size and position, including the heights used in the model (roof 4.27 m, inlet filter 6.15 m, stack 7.30 m). The brochure's separate power control module is not part of the 56 ft footprint and is not modelled.

### M35

Life Cycle Power publishes no layout. The arrangement is modelled on the public 34 MW two-trailer class, read from GE Vernova's TM2500 DLE brochure: <https://gevernova.com/content/dam/gepower-new/global/en_US/downloads/gas-new-site/resources/GEA31885B-TM2500DLE-brochure.pdf>. It shows turbine and generator trailers with a top-mounted inlet filter and exhaust silencer, a turbine ventilation fan, an auxiliary skid and control panel platform, and a separate control house trailer. This is not a statement of which turbine the M35 uses.

Estimates: everything except the 110 x 40 ft outline, including the auxiliary skid trailer with its two lube oil coolers and tanks, the cable trays and pipe runs, and all heights (silencer outlet about 10.9 m).

### Switchyard and pad tile

Entirely estimates: a generic step-up transformer, breaker and two bus gantries on a 34 x 22 ft pad, and a 20 x 20 ft concrete tile. They show that power leaves through a switchyard; they are not a design.

## Livery

Life Cycle Power colours: navy `#001232`, blue `#1a6fcf` and `#123f93`, gold `#fdb918` for handrails and small accents, white and brushed steel. This is a visualization livery, not a photograph of the fleet's paint.
