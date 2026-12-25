"""SMT60 class package, 5.7 MW: one trailer, 56 x 8.5 ft including everything.

Arrangement follows the public Solar Taurus 60 mobile power unit brochure (see
../SOURCES.md); all component sizes are estimates. +z is the tractor end: the
exhaust silencer and stack stand on the gooseneck there.
"""

import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit
import lib

PI = math.pi
BEACON = [0.0, 5.05, -4.6]
DECK, NECK, ROOF = 1.28, 1.64, 4.27
HALF = 1.275  # deck half width (8.5 ft is 2.59 m)
WALL = 1.17


def smt60(a):
    n = a.node("smt60")
    kit.bed(n, 0.0, -8.5, 8.5, HALF, DECK, (-7.35, -5.95, -4.55), neck=(3.9, 8.5, NECK))
    for z in (-3.3, 3.35):
        for s in (-1, 1):
            kit.jack(n, s * 1.06, z, DECK - 0.1)
    for s in (-1, 1):  # gooseneck jacks
        kit.jack(n, s * 1.06, 7.9, NECK - 0.2)
        # equipment boxes slung under the deck
        for z0, z1 in ((-2.8, -0.6), (-0.4, 1.4), (1.6, 3.0)):
            lib.span(n, "blue_deep", (s * 0.66, 0.55, z0), (s * 1.22, DECK - 0.16, z1), bevel=0.03)
            for z in (z0 + 0.3, z1 - 0.3):
                lib.box(n, "steel_brushed", (s * 1.228, 0.86, z), (0.012, 0.05, 0.16), bevel=0, micro=True)
            lib.box(n, "navy", (s * 1.224, 0.83, (z0 + z1) / 2), (0.008, 0.46, 0.022), bevel=0, micro=True)
        lib.cyl(n, "steel_brushed", (s * 0.95, 0.8, 4.4), 0.19, 1.5, axis="z", seg=12, bevel=0.03)

    # generator (rear), gearbox and turbine enclosure
    z0, z1 = -7.9, 3.8
    kit.enclosure(n, 0.0, z0, z1, WALL, DECK, ROOF, pitch=1.15)
    kit.doors(n, 0.0, WALL, (-4.35, -3.2), 2.62, w=0.8, h=2.15)
    kit.doors(n, 0.0, WALL, (-0.95, 0.15, 1.25), 2.62, w=0.8, h=2.15)
    kit.vents(n, 0.0, WALL, -6.55, 3.05, 1.75, 1.5)
    kit.vents(n, 0.0, WALL, 2.75, 3.1, 1.2, 1.45)
    kit.vents(n, 0.0, WALL, -2.1, 3.6, 0.8, 0.6, pitch=0.08)
    for s in (-1, 1):
        for z in (-6.55, 2.75):
            lib.door(n, (s * WALL, 1.83, z), "+x" if s > 0 else "-x", 1.0, 0.7)
        lib.box(n, "gold", (s * (WALL + 0.006), DECK + 0.14, (z0 + z1) / 2), (0.012, 0.05, z1 - z0 - 0.3), bevel=0)
        # cable tray along the deck edge
        for y in (DECK + 0.02,):
            lib.box(n, "steel_brushed", (s * 1.235, y, -2.0), (0.08, 0.03, 9.6), bevel=0)
            for k in range(2):
                lib.pipe(n, "rubber", [(s * (1.215 + k * 0.035), y + 0.04, -6.7), (s * (1.215 + k * 0.035), y + 0.04, 2.7)], 0.018, seg=5, micro=True)
    lib.band(n, 1.95, "blue", "blue_deep", y0=DECK)

    # turbine inlet air filter on the roof
    kit.filter_house(n, 0.0, -1.35, 1.55, 0.62, 0.55, 4.34, 6.15, tiers=3)
    for z in (-1.1, 1.3):
        lib.box(n, "graphite", (0, ROOF + 0.04, z), (1.5, 0.09, 0.14), bevel=0)
    lib.rect_loft(n, "white_dark", (0, ROOF, 0.1), (1.7, 1.9), (0, 4.36, 0.1), (1.25, 2.6))
    # ventilation elbows at both ends of the roof
    for z, d in ((-6.9, -1), (2.75, 1)):
        lib.box(n, "steel_brushed", (0, ROOF + 0.05, z), (1.15, 0.1, 1.0))
        # elbow hood with its mouth facing along the trailer
        profile = [(z - d * 0.45, ROOF + 0.1), (z + d * 0.3, ROOF + 0.1), (z + d * 0.3, 4.72), (z + d * 0.68, 4.72),
                   (z + d * 0.68, 5.5), (z - d * 0.05, 5.5), (z - d * 0.3, 5.38), (z - d * 0.45, 5.12)]
        lib.prism(n, "white", profile, 0.95, plane="zy", bevel=0.02)
        lib.box(n, "rubber", (0, 5.11, z + d * 0.686), (0.82, 0.62, 0.012), bevel=0)
        for y in (4.95, 5.11, 5.27):
            lib.box(n, "steel_brushed", (0, y, z + d * 0.698), (0.86, 0.035, 0.012), bevel=0)
    # oil mist eliminator
    lib.pipe(n, "steel_brushed", [(0.72, ROOF, -2.45), (0.72, 5.6, -2.45), (0.72, 5.75, -2.25), (0.72, 5.55, -2.15)], 0.08, seg=10, bend=0.16)
    lib.cyl(n, "aluminium", (0.72, 4.75, -2.45), 0.17, 0.55, seg=14, bevel=0.02)
    # roof handrail around the generator end
    for s in (-1, 1):
        kit.rail(n, [(s * 1.13, ROOF, -7.8), (s * 1.13, ROOF, -2.9)])
    kit.rail(n, [(-1.13, ROOF, -7.8), (-0.6, ROOF, -7.8)])

    # exhaust: collector duct, silencer and stack on the gooseneck
    ez = 5.75
    lib.rect_loft(n, "steel_brushed", (0, 2.65, z1), (1.7, 1.8), (0, 2.65, ez - 0.9), (1.35, 1.45), axis="z")
    for z in (z1 + 0.06, ez - 0.95):
        lib.box(n, "graphite", (0, 2.65, z), (1.82 if z < 4.5 else 1.47, 1.92 if z < 4.5 else 1.57, 0.1))
    lib.box(n, "graphite", (0, NECK + 0.09, ez), (2.2, 0.18, 2.3))
    lib.lathe(n, "steel_brushed", [(0.0, 0.9), (0.12, 1.08), (2.55, 1.08), (3.15, 0.74), (3.3, 0.74)], (0, NECK + 0.16, ez), axis="y", seg=28, cap0=True)
    for y in (2.0, 2.9, 3.8, 4.3):
        lib.ring_band(n, "aluminium", (0, y, ez), 1.06, 1.12, 0.09, axis="y", seg=28)
    lib.lathe(n, "steel_brushed", [(0, 0.72), (2.2, 0.72), (2.2, 0.66), (0, 0.66)], (0, NECK + 3.45, ez), axis="y", seg=28, closed=True)
    lib.ring_band(n, "graphite", (0, NECK + 3.5, ez), 0.71, 0.82, 0.1, axis="y", seg=28)
    lib.ring_band(n, "navy", (0, NECK + 5.55, ez), 0.71, 0.77, 0.22, axis="y", seg=28)
    lib.cyl(n, "rubber", (0, NECK + 5.3, ez), 0.67, 0.04, seg=28, bevel=0)
    lib.ladder(n, (0.0, NECK, ez + 1.09), 3.0, "+z")

    # skids at the tip of the gooseneck: fuel filter, atomising air compressor
    lib.span(n, "white", (-1.1, NECK, 7.45), (-0.15, NECK + 1.1, 8.3), bevel=0.05)
    lib.louvres(n, (-0.625, NECK + 0.55, 8.3), "+z", 0.6, 0.7, 0.11, depth=0.03)
    lib.cyl(n, "steel_brushed", (0.55, NECK + 0.6, 7.85), 0.24, 1.2, seg=16, bevel=0.06)
    lib.cyl(n, "gold", (0.55, NECK + 1.27, 7.85), 0.09, 0.14, seg=10, bevel=0)
    lib.pipe(n, "steel_brushed", [(0.55, NECK + 0.4, 7.6), (0.55, NECK + 0.4, 6.95), (0.2, 2.1, 6.9)], 0.07, seg=8)
    lib.pipe(n, "gold", [(1.0, NECK + 0.15, 8.2), (1.0, NECK + 0.15, 4.2), (1.0, 2.0, 3.8)], 0.05, seg=8)

    # rear platform, ladder and rails
    lib.grating(n, -1.24, 1.24, -8.45, -7.92, DECK + 0.02, pitch=0.16)
    kit.rail(n, [(-1.22, DECK, -7.95), (-1.22, DECK, -8.42), (-0.35, DECK, -8.42)])
    kit.rail(n, [(1.22, DECK, -7.95), (1.22, DECK, -8.42), (0.35, DECK, -8.42)])
    for x in (-0.25, 0.25):
        lib.rod(n, "gold", (x, 0.0, -8.49), (x, DECK + 0.9, -8.49), 0.024, seg=6)
    for i in range(1, 5):
        lib.rod(n, "steel_brushed", (-0.25, i * 0.29, -8.49), (0.25, i * 0.29, -8.49), 0.016, seg=5)
    lib.door(n, (0.0, 2.45, -7.9), "-z", 1.0, 2.05)


def check(a):
    lib.check_package(a, "smt60", 8.5, 56, BEACON)


ASSETS = {"smt60": {"fn": smt60, "check": check, "ao": 1024, "cull_down": ("smt60",),
                    "node_info": {"smt60": {"beacon": BEACON}}}}

if __name__ == "__main__":
    lib.main(ASSETS)
