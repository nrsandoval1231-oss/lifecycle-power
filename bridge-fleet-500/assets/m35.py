"""35 MW package, 110 x 40 ft overall: turbine and generator trailers in line,
with a control house trailer and an auxiliary skid trailer beside them.

Arrangement is modelled on the public two-trailer 34 MW class (see
../SOURCES.md); all component sizes are estimates. +z is the tractor end.
"""

import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit
import lib

PI = math.pi
BEACON = [-2.4, 5.55, -8.4]
MX, SX = -2.4, 3.85  # centre lines of the main and the side trailers
DECK = 1.62
SDECK = 1.42


def turbine_trailer(n):
    x = MX
    kit.bed(n, x, -1.0, 16.6, 1.7, DECK, (0.1, 1.55, 3.0, 4.45), neck=(12.6, 16.6, 1.9))
    for z in (6.6, 12.0):
        for s in (-1, 1):
            kit.jack(n, x + s * 1.55, z, DECK - 0.15)
    for s in (-1, 1):
        kit.jack(n, x + s * 1.55, 15.9, 1.7)
        for z0, z1 in ((5.6, 8.2), (8.4, 11.4)):
            lib.span(n, "blue_deep", (x + s * 0.8, 0.6, z0), (x + s * 1.62, DECK - 0.2, z1), bevel=0.03)
            for z in (z0 + 0.4, (z0 + z1) / 2, z1 - 0.4):
                lib.box(n, "steel_brushed", (x + s * 1.628, 1.0, z), (0.012, 0.06, 0.18), bevel=0, micro=True)

    # turbine enclosure
    z0, z1 = -0.6, 8.2
    kit.enclosure(n, x, z0, z1, 1.66, DECK, 4.85, pitch=1.25)
    kit.doors(n, x, 1.66, (0.55, 1.75), 2.9, w=0.85, h=2.15)
    kit.doors(n, x, 1.66, (5.4, 6.6), 2.9, w=0.85, h=2.15, window=True)
    kit.vents(n, x, 1.66, 3.6, 3.85, 1.9, 1.35)
    kit.vents(n, x, 1.66, 7.5, 3.9, 1.0, 1.1)
    for s in (-1, 1):
        lib.door(n, (x + s * 1.66, 2.3, 3.6), "+x" if s > 0 else "-x", 1.5, 1.0)
        lib.box(n, "gold", (x + s * 1.667, DECK + 0.14, (z0 + z1) / 2), (0.012, 0.06, z1 - z0 - 0.3), bevel=0)

    # inlet filter house with stacked hoods, then the plenum into the enclosure
    kit.filter_house(n, x, 8.45, 14.0, 1.75, 1.25, DECK + 0.02, 6.35, tiers=4)
    lib.span(n, "white_dark", (x - 1.2, 2.2, 8.15), (x + 1.2, 4.6, 8.5), bevel=0.03)
    # ventilation fan on the roof with its duct to the filter house
    lib.duct(n, "white", [(x, 4.85, 7.2), (x, 5.6, 7.2), (x, 5.6, 8.5)], 1.4, 0.7, bend=0.4, caps=False)
    lib.cyl(n, "white_dark", (x, 6.05, 7.2), 0.55, 0.35, seg=22, bevel=0.03)
    lib.cyl(n, "steel_brushed", (x, 6.45, 7.2), 0.3, 0.5, seg=16, bevel=0.06)

    # exhaust: transition, silencer box, sideways outlet
    ez, ex = 2.15, x
    lib.rect_loft(n, "steel_brushed", (ex, 4.85, ez), (2.4, 2.8), (ex, 5.9, ez), (3.3, 3.9))
    lib.span(n, "steel_brushed", (ex - 1.65, 5.9, ez - 1.95), (ex + 1.65, 8.5, ez + 1.95), bevel=0.05)
    for y in (5.95, 6.8, 7.65, 8.47):
        kit.flange_band(n, ex, y, ez, 3.3, 3.9, 0.1, "aluminium")
    for s in (-1, 1):
        for dz in (-1.3, -0.65, 0.0, 0.65, 1.3):
            lib.box(n, "aluminium", (ex + s * 1.67, 7.2, ez + dz), (0.06, 2.5, 0.08), bevel=0)
        for dx in (-0.8, 0.0, 0.8):
            lib.box(n, "aluminium", (ex + dx, 7.2, ez + s * 1.97), (0.08, 2.5, 0.06), bevel=0)
    lib.rect_loft(n, "steel_brushed", (ex, 8.52, ez), (2.9, 3.4), (ex - 0.45, 9.7, ez), (2.4, 2.9))
    lib.rect_loft(n, "steel_brushed", (ex - 0.45, 9.7, ez), (2.4, 2.9), (ex - 1.35, 10.45, ez), (1.5, 2.9), bevel=0.02)
    lib.box(n, "graphite", (ex - 1.37, 10.47, ez), (1.3, 0.06, 2.65), bevel=0, rot=(0, 0, 0.7))
    lib.box(n, "navy", (ex, 8.3, ez), (3.38, 0.22, 3.98), bevel=0.012)
    # silencer service platform with rails and ladder
    for s in (-1, 1):
        lib.grating(n, ex - 1.75, ex + 1.75, ez + s * 2.02 - 0.3, ez + s * 2.02 + 0.3, 5.95, pitch=0.18)
        kit.rail(n, [(ex - 1.75, 5.95, ez + s * 2.3), (ex + 1.75, 5.95, ez + s * 2.3)])
        for dx in (-1.6, 1.6):
            lib.rod(n, "graphite", (ex + dx, 5.9, ez + s * 2.25), (ex + dx * 0.8, 4.9, ez + s * 1.7), 0.05)
    lib.ladder(n, (x + 1.66, DECK, ez + 2.45), 4.4, "+x")

    # open auxiliary platform at the front: panels, lube oil tank, rails
    lib.grating(n, x - 1.68, x + 1.68, 14.1, 16.55, 1.92, pitch=0.2)
    lib.span(n, "white", (x - 1.45, 1.92, 14.25), (x - 0.35, 3.75, 15.3), bevel=0.05)
    lib.door(n, (x - 0.9, 2.85, 15.3), "+z", 0.85, 1.6, panel="white", trim="white_dark")
    lib.cyl(n, "steel_brushed", (x + 0.75, 2.5, 14.75), 0.45, 1.15, seg=20, bevel=0.1)
    lib.cyl(n, "steel_brushed", (x + 0.75, 2.35, 15.85), 0.28, 0.8, axis="x", seg=14, bevel=0.06)
    lib.pipe(n, "gold", [(x + 0.75, 3.1, 14.75), (x + 0.75, 3.55, 14.75), (x + 0.75, 3.55, 14.0)], 0.07, seg=8)
    kit.rail(n, [(x - 1.66, 1.92, 14.15), (x - 1.66, 1.92, 16.52), (x + 1.66, 1.92, 16.52), (x + 1.66, 1.92, 15.5)])
    for s in (-1, 1):
        lib.box(n, "graphite", (x + s * 1.62, 3.3, 14.15), (0.09, 2.8, 0.09), bevel=0)
    lib.span(n, "white_dark", (x - 1.72, 4.65, 14.05), (x + 1.72, 4.75, 15.6), bevel=0.02)
    for s in (-1, 1):
        lib.box(n, "graphite", (x + s * 1.62, 3.3, 15.5), (0.09, 2.8, 0.09), bevel=0)
    # filter house roof rail
    for s in (-1, 1):
        kit.rail(n, [(x + s * 1.72, 6.35, 8.5), (x + s * 1.72, 6.35, 13.95)])
    kit.rail(n, [(x - 1.72, 6.35, 13.95), (x + 1.72, 6.35, 13.95)])


def generator_trailer(n):
    x = MX
    kit.bed(n, x, -16.7, -1.3, 1.7, DECK, (-15.6, -14.15, -12.7, -11.25), neck=(-3.7, -1.3, 1.8))
    for z in (-9.6, -4.4):
        for s in (-1, 1):
            kit.jack(n, x + s * 1.55, z, DECK - 0.15)
    for s in (-1, 1):
        for z0, z1 in ((-9.0, -6.9), (-6.7, -4.9)):
            lib.span(n, "blue_deep", (x + s * 0.8, 0.6, z0), (x + s * 1.62, DECK - 0.2, z1), bevel=0.03)
            for z in (z0 + 0.4, z1 - 0.4):
                lib.box(n, "steel_brushed", (x + s * 1.628, 1.0, z), (0.012, 0.06, 0.18), bevel=0, micro=True)
    z0, z1 = -15.0, -1.7
    kit.enclosure(n, x, z0, z1, 1.64, DECK, 4.6, pitch=1.25)
    kit.doors(n, x, 1.64, (-14.1, -12.95), 2.9, w=0.85, h=2.15)
    kit.doors(n, x, 1.64, (-3.65, -2.55), 2.9, w=0.85, h=2.15)
    kit.vents(n, x, 1.64, -11.1, 3.5, 2.0, 1.7)
    kit.vents(n, x, 1.64, -5.6, 3.5, 2.0, 1.7)
    kit.doors(n, x, 1.64, (-8.9, -7.8), 2.9, w=0.85, h=2.15)
    for s in (-1, 1):
        lib.box(n, "gold", (x + s * 1.647, DECK + 0.14, (z0 + z1) / 2), (0.012, 0.06, z1 - z0 - 0.3), bevel=0)
    # generator air inlet and outlet hoods on the roof
    for zc in (-4.7, -12.1):
        lib.span(n, "blue_deep", (x - 1.15, 4.6, zc - 1.25), (x + 1.15, 4.85, zc + 1.25), bevel=0.03)
        lib.rect_loft(n, "white", (x, 4.85, zc), (2.1, 2.3), (x, 5.3, zc), (2.9, 2.5))
        lib.span(n, "white", (x - 1.45, 5.3, zc - 1.25), (x + 1.45, 6.4, zc + 1.25), bevel=0.05)
        lib.span(n, "white_dark", (x - 1.5, 6.4, zc - 1.3), (x + 1.5, 6.5, zc + 1.3), bevel=0.02)
        for s, normal in ((-1, "-x"), (1, "+x")):
            lib.louvres(n, (x + s * 1.45, 5.86, zc), normal, 2.25, 0.92, 0.12, frame="white_dark", depth=0.05)
    # exciter cover and bus duct end
    lib.cyl(n, "steel_brushed", (x, 4.65, -8.4), 0.35, 0.12, seg=20, bevel=0.02)
    lib.span(n, "white_dark", (x - 1.3, 2.0, -15.7), (x + 1.3, 4.1, -15.0), bevel=0.05)
    for dx in (-0.65, 0.0, 0.65):
        lib.cyl(n, "insulator", (x + dx, 4.3, -15.35), 0.11, 0.4, seg=12, bevel=0)
        lib.cyl(n, "copper", (x + dx, 4.56, -15.35), 0.05, 0.14, seg=8, bevel=0)
    lib.grating(n, x - 1.68, x + 1.68, -16.65, -15.75, DECK + 0.02, pitch=0.2)
    kit.rail(n, [(x - 1.66, DECK, -15.75), (x - 1.66, DECK, -16.62), (x + 1.66, DECK, -16.62), (x + 1.66, DECK, -15.75)])
    for s in (-1, 1):
        kit.rail(n, [(x + s * 1.58, 4.6, -10.6), (x + s * 1.58, 4.6, -6.2)])
    lib.ladder(n, (x + 1.64, DECK, -10.0), 3.0, "+x")
    # coupling guard between the trailers
    lib.span(n, "graphite", (x - 0.85, 2.0, -1.72), (x + 0.85, 3.7, -0.58), bevel=0.12)
    for z in (-1.62, -0.7):
        lib.span(n, "steel_brushed", (x - 0.92, 1.95, z - 0.05), (x + 0.92, 3.76, z + 0.05), bevel=0.012)


def control_house(n):
    x, z0, z1 = SX, 1.2, 15.6
    kit.bed(n, x, z0 - 0.4, 16.5, 1.5, SDECK, (2.0, 3.45), neck=(13.4, 16.5, 1.55))
    for z in (5.6, 12.6):
        for s in (-1, 1):
            kit.jack(n, x + s * 1.36, z, SDECK - 0.15)
    y1 = 4.45
    kit.enclosure(n, x, z0, z1, 1.45, SDECK + 0.12, y1, mat="white", trim="white_dark", pitch=1.4)
    lib.band(n, SDECK + 0.62, "white", "blue_deep", y0=SDECK)
    kit.doors(n, x, 1.45, (5.0, 11.4), SDECK + 1.3, w=0.95, h=2.15, panel="white", trim="navy", sides=(1,), window=True)
    kit.doors(n, x, 1.45, (8.2,), SDECK + 1.3, w=0.95, h=2.15, panel="white", trim="navy", sides=(-1,))
    for z in (2.6, 8.2, 13.6):
        lib.louvres(n, (x + 1.45, 3.1, z), "+x", 1.1, 0.95, 0.12, frame="white_dark", depth=0.04)
    for z in (3.6, 12.8):
        lib.louvres(n, (x - 1.45, 3.1, z), "-x", 1.1, 0.95, 0.12, frame="white_dark", depth=0.04)
    # rooftop HVAC
    for z in (4.0, 12.0):
        lib.span(n, "white_dark", (x - 0.85, y1, z - 0.85), (x + 0.85, y1 + 0.55, z + 0.85), bevel=0.06)
        lib.ring_band(n, "graphite", (x, y1 + 0.58, z), 0.42, 0.52, 0.06, axis="y", seg=18)
        lib.cyl(n, "rubber", (x, y1 + 0.555, z), 0.43, 0.02, seg=18, bevel=0)
        for k in range(3):
            lib.box(n, "steel_brushed", (x, y1 + 0.585, z), (0.84, 0.02, 0.06), bevel=0, rot=(0, k * PI / 3, 0), micro=True)
    # landings and stairs to the two doors (within the 40 ft width)
    for z in (5.0, 11.4):
        lib.grating(n, x + 1.5, 6.07, z - 0.65, z + 0.65, SDECK + 0.2, pitch=0.16)
        kit.rail(n, [(6.04, SDECK + 0.2, z - 0.62), (6.04, SDECK + 0.2, z + 0.62)])
        lib.stairs(n, (5.67, 0.09, z + 2.65), (5.67, SDECK + 0.2, z + 0.65), width=0.8, rails=False)
        kit.rail(n, [(6.04, 0.05, z + 2.65), (6.04, SDECK + 0.2, z + 0.65)], height=1.0)


def aux_skid(n):
    x = SX
    kit.bed(n, x, -16.2, -0.4, 1.5, SDECK, (-15.2, -13.75), neck=(-3.0, -0.4, 1.55))
    for z in (-11.6, -4.0):
        for s in (-1, 1):
            kit.jack(n, x + s * 1.36, z, SDECK - 0.15)
    # two lube oil coolers with fans on top
    for zc in (-13.1, -9.7):
        for dx in (-1.3, 1.3):
            for dz in (-1.4, 1.4):
                lib.box(n, "graphite", (x + dx, (SDECK + 2.6) / 2, zc + dz), (0.12, 2.6 - SDECK, 0.12), bevel=0)
        lib.span(n, "steel_brushed", (x - 1.3, 2.45, zc - 1.42), (x + 1.3, 3.05, zc + 1.42), bevel=0.02)
        for s in (-1, 1):
            for k in range(8 if lib.LO() else 18):
                z = zc - 1.3 + 2.6 * (k + 0.5) / (8 if lib.LO() else 18)
                lib.box(n, "louver", (x + s * 1.315, 2.75, z), (0.03, 0.46, 0.06), bevel=0)
        lib.span(n, "blue", (x - 1.4, 3.05, zc - 1.52), (x + 1.4, 3.5, zc + 1.52), bevel=0.04)
        for dz in (-0.75, 0.75):
            lib.lathe(n, "white", [(0, 0.66), (0.3, 0.62), (0.3, 0.57), (0, 0.6)], (x, 3.5, zc + dz), axis="y", seg=22, closed=True)
            lib.cyl(n, "rubber", (x, 3.515, zc + dz), 0.6, 0.03, seg=22, bevel=0)
            lib.cyl(n, "graphite", (x, 3.64, zc + dz), 0.13, 0.22, seg=10, bevel=0)
            for k in range(6):
                t = 2 * PI * k / 6
                lib.box(n, "aluminium", (x + 0.32 * math.cos(t), 3.66, zc + dz + 0.32 * math.sin(t)), (0.42, 0.012, 0.18), bevel=0, rot=(0.28, -t, 0))
            for k in range(3):
                lib.box(n, "graphite", (x, 3.79, zc + dz), (1.22, 0.015, 0.02), bevel=0, rot=(0, k * PI / 3, 0), micro=True)
    lib.band(n, 3.14, "blue", "gold", y0=3.06)
    # horizontal tanks on saddles and a vertical separator
    for dx in (-0.68, 0.68):
        lib.cyl(n, "white", (x + dx, 2.15, -6.0), 0.6, 3.6, axis="z", seg=22, bevel=0.18)
        for z in (-7.2, -4.8):
            lib.box(n, "graphite", (x + dx, 1.6, z), (1.0, 0.36, 0.22))
            lib.ring_band(n, "navy", (x + dx, 2.15, z), 0.59, 0.625, 0.12, axis="z", seg=22)
        lib.pipe(n, "steel_brushed", [(x + dx, 2.7, -5.2), (x + dx, 3.15, -5.2), (x, 3.15, -5.2), (x, 3.15, -8.0)], 0.09, seg=8)
    lib.cyl(n, "steel_brushed", (x + 0.55, 2.65, -3.4), 0.52, 2.45, seg=22, bevel=0.2)
    lib.ring_band(n, "graphite", (x + 0.55, 3.4, -3.4), 0.51, 0.57, 0.08, axis="y", seg=22)
    lib.span(n, "blue", (x - 1.4, SDECK, -4.0), (x - 0.25, 3.1, -2.7), bevel=0.05)
    lib.door(n, (x - 0.82, 2.2, -2.7), "+z", 0.9, 1.4)
    # pumps and manifold
    for z in (-2.0, -1.2):
        lib.cyl(n, "blue_deep", (x + 0.2, SDECK + 0.3, z), 0.24, 0.8, axis="x", seg=14, bevel=0.04)
        lib.cyl(n, "steel_brushed", (x - 0.35, SDECK + 0.3, z), 0.19, 0.3, axis="x", seg=14, bevel=0.03)
        lib.box(n, "graphite", (x, SDECK + 0.05, z), (1.3, 0.1, 0.45), bevel=0)
        lib.pipe(n, "gold", [(x - 0.35, SDECK + 0.45, z), (x - 0.35, SDECK + 0.95, z), (x - 1.1, SDECK + 0.95, z), (x - 1.1, SDECK + 0.95, -6.0)], 0.06, seg=8)
    for s in (-1, 1):
        kit.rail(n, [(x + s * 1.46, SDECK, -8.0), (x + s * 1.46, SDECK, -1.0)])
    kit.rail(n, [(x - 1.46, SDECK, -16.1), (x + 1.46, SDECK, -16.1)])
    lib.ladder(n, (x, 0.0, -16.2), SDECK + 0.9, "-z")


def links(n):
    """Cable trays and pipework between the two rows."""
    for z, y in ((5.9, 3.65), (13.0, 3.1), (-2.2, 3.4)):
        x0, x1 = MX + 1.7, SX - 1.45
        if z < 0:
            x0 = MX + 1.64
        for dz in (-0.28, 0.28):
            lib.box(n, "steel_brushed", ((x0 + x1) / 2, y, z + dz), (x1 - x0, 0.1, 0.04), bevel=0)
        k = int((x1 - x0) / 0.32)
        for i in range(k):
            lib.box(n, "steel_brushed", (x0 + (x1 - x0) * (i + 0.5) / k, y - 0.04, z), (0.05, 0.02, 0.56), bevel=0, micro=True)
        for dz in (-0.14, 0.0, 0.14):
            lib.pipe(n, "rubber", [(x0, y + 0.02, z + dz), (x1, y + 0.02, z + dz)], 0.045, seg=6)
        for x in (x0 + 0.5, x1 - 0.5):
            lib.box(n, "graphite", (x, y / 2, z), (0.1, y - 0.1, 0.1), bevel=0)
            lib.box(n, "graphite", (x, 0.03, z), (0.4, 0.06, 0.4), bevel=0)
    # lube oil and fuel lines from the auxiliary skid to the turbine
    for i, (dz, mat) in enumerate(((0.0, "steel_brushed"), (0.4, "steel_brushed"), (0.8, "gold"))):
        y = 0.35 + i * 0.02
        z = -8.0 + dz
        lib.pipe(n, mat, [(SX - 1.1, SDECK - 0.2, z), (SX - 1.8, y, z), (0.3 + dz * 0.4, y, z), (0.3 + dz * 0.4, y, 4.8 + dz), (MX + 1.5, y, 4.8 + dz), (MX + 1.1, DECK - 0.2, 4.8 + dz)], 0.085, seg=8, bend=0.35)
    for z in (-5.0, -1.5, 2.5):
        lib.box(n, "concrete", (0.5, 0.11, z), (0.9, 0.22, 0.35))
    # power cables off the generator end
    for i in range(5):
        x = MX - 0.6 + i * 0.3
        lib.pipe(n, "rubber", [(x, 2.0, -15.55), (x, 0.06, -16.2), (x - 1.2, 0.06, -16.68)], 0.05, seg=6, bend=0.6)


def m35(a):
    n = a.node("m35")
    turbine_trailer(n)
    generator_trailer(n)
    for part in (control_house, aux_skid):
        t = lib.Node(part.__name__, (0, 0, 0), False, a)
        part(t)
        lib.merge(n, t)
    links(n)
    lib.band(n, 2.35, "blue", "blue_deep", y0=DECK)


def check(a):
    lib.check_package(a, "m35", 40, 110, BEACON)


ASSETS = {"m35": {"fn": m35, "check": check, "ao": 1024, "cull_down": ("m35",),
                  "node_info": {"m35": {"beacon": BEACON}}}}

if __name__ == "__main__":
    lib.main(ASSETS)
