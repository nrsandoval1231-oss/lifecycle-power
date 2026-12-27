"""Small pad switchyard, 34 x 22 ft: step-up transformer, breaker and two bus
gantries with post insulators on a kerbed pad. Sizes are estimates."""

import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib

PI = math.pi
PHASES = (-1.25, 0.0, 1.25)


def bushing(n, base, tip, r, sheds):
    b, t = lib.Vector(base), lib.Vector(tip)
    d = t - b
    length = d.length
    prof = [(0.0, r * 1.3), (length * 0.08, r * 1.3), (length * 0.09, r * 0.8)]
    if not lib.LO():
        step = length * 0.8 / sheds
        for i in range(sheds):
            z = length * 0.11 + i * step
            prof += [(z, r * 0.75), (z + step * 0.45, r * 1.75), (z + step * 0.6, r * 0.72)]
    prof += [(length * 0.93, r * 0.65), (length, r * 0.55)]
    lib.lathe(n, "insulator", prof, b, axis=d, seg=10, cap1=True)
    lib.cyl(n, "aluminium", t + d.normalized() * 0.06, r * 0.5, 0.14, axis=d, seg=8, bevel=0)


def switchyard(a):
    n = a.node("switchyard")
    W, D = 5.18, 3.35
    lib.span(n, "aggregate", (-W + 0.2, 0.0, -D + 0.2), (W - 0.2, 0.1, D - 0.2), bevel=0)
    for x in (-W + 0.1, W - 0.1):
        lib.box(n, "concrete", (x, 0.11, 0), (0.2, 0.22, 2 * D))
    for z in (-D + 0.1, D - 0.1):
        lib.box(n, "concrete", (0, 0.11, z), (2 * W - 0.4, 0.22, 0.2))

    # step-up transformer
    x = -2.9
    lib.box(n, "concrete", (x, 0.22, 0), (2.7, 0.26, 2.2))
    lib.box(n, "white_dark", (x, 1.55, 0), (2.0, 2.3, 1.5), bevel=0.06)
    lib.box(n, "white", (x, 2.76, 0), (2.16, 0.12, 1.66))
    lib.box(n, "graphite", (x, 0.44, 0), (2.1, 0.18, 1.6))
    for dx in (-0.6, 0.0, 0.6):
        for z in (-0.78, 0.78):
            lib.box(n, "white_dark", (x + dx, 1.55, z), (0.09, 2.15, 0.07))
    for s in (-1, 1):  # radiator banks
        zc = s * 1.33
        k = 6 if lib.LO() else 11
        for i in range(k):
            lib.box(n, "aluminium", (x - 0.75 + 1.5 * (i + 0.5) / k, 1.55, zc), (0.025, 1.75, 0.6), bevel=0)
        for y in (0.75, 2.35):
            lib.pipe(n, "graphite", [(x - 0.78, y, zc), (x + 0.78, y, zc)], 0.07, seg=8)
            lib.pipe(n, "graphite", [(x, y, s * 0.75), (x, y, zc)], 0.07, seg=8)
        for dx in (-0.4, 0.4):
            lib.ring_band(n, "graphite", (x + dx, 0.55, zc), 0.24, 0.29, 0.1, axis="y", seg=12)
    lib.cyl(n, "white", (x - 0.75, 3.45, 0), 0.28, 1.4, axis="z", seg=16, bevel=0.05)
    for z in (-0.45, 0.45):
        lib.box(n, "graphite", (x - 0.75, 3.0, z), (0.09, 0.4, 0.09), bevel=0)
    for z in (-0.5, 0.0, 0.5):
        lib.cyl(n, "white_dark", (x + 0.45, 2.98, z), 0.15, 0.32, seg=12, bevel=0)
        bushing(n, (x + 0.45, 3.12, z), (x + 0.65, 4.45, z * 2.0), 0.085, 7)
        bushing(n, (x - 1.15, 1.75, z), (x - 1.55, 2.25, z), 0.055, 3)
    lib.box(n, "white", (x + 1.12, 1.4, -0.35), (0.24, 0.9, 0.6))
    lib.box(n, "gold", (x + 1.245, 1.65, -0.35), (0.012, 0.2, 0.24), bevel=0)

    # dead tank breaker, one tank per phase
    for z in PHASES:
        lib.box(n, "concrete", (0.1, 0.16, z), (1.0, 0.16, 0.6))
        for dx in (-0.35, 0.35):
            for dz in (-0.2, 0.2):
                lib.box(n, "steel_brushed", (0.1 + dx, 0.75, z + dz), (0.07, 1.1, 0.07), bevel=0)
        lib.cyl(n, "white_dark", (0.1, 1.5, z), 0.27, 1.15, axis="x", seg=16, bevel=0.05)
        for dx in (-0.5, 0.5):
            lib.ring_band(n, "graphite", (0.1 + dx, 1.5, z), 0.26, 0.31, 0.06, axis="x", seg=16)
        for s in (-1, 1):
            base = (0.1 + s * 0.3, 1.7, z)
            bushing(n, base, (0.1 + s * 0.72, 2.95, z), 0.075, 7)
    lib.box(n, "white", (0.1, 1.0, 2.15), (0.7, 1.3, 0.4))
    lib.door(n, (0.1, 1.0, 2.35), "+z", 0.55, 1.05, panel="white", trim="white_dark")

    # two bus gantries
    for gx in (2.2, 4.35):
        for z in (-2.45, 2.45):
            lib.box(n, "concrete", (gx, 0.2, z), (0.6, 0.22, 0.6))
            for dx in (-0.16, 0.16):
                for dz in (-0.16, 0.16):
                    lib.rod(n, "steel_brushed", (gx + dx, 0.3, z + dz), (gx + dx * 0.6, 4.6, z + dz * 0.6), 0.033, seg=5)
            for i in range(5):
                y0, y1 = 0.35 + i * 0.84, 0.35 + (i + 1) * 0.84
                for dz in (-0.14, 0.14):
                    lib.rod(n, "steel_brushed", (gx - 0.14, y0, z + dz), (gx + 0.14, y1, z + dz), 0.016, seg=4, micro=True)
                for dx in (-0.14, 0.14):
                    lib.rod(n, "steel_brushed", (gx + dx, y1, z - 0.14), (gx + dx, y0, z + 0.14), 0.016, seg=4, micro=True)
        for y in (4.3, 4.6):
            lib.box(n, "steel_brushed", (gx, y, 0), (0.12, 0.09, 5.1))
        for i in range(12):
            lib.rod(n, "steel_brushed", (gx, 4.3, -2.4 + i * 0.4), (gx, 4.6, -2.2 + i * 0.4), 0.018, seg=4)
        for z in PHASES:
            bushing(n, (gx, 4.64, z), (gx, 5.3, z), 0.07, 5)
        lib.rod(n, "steel_brushed", (gx, 4.6, 2.45), (gx, 5.75, 2.45), 0.03, seg=6)
    for z in PHASES:
        lib.pipe(n, "aluminium", [(x + 0.65, 4.55, z * 0.8), (-1.2, 3.6, z), (-0.62, 3.05, z)], 0.035, seg=6, bend=0.5)
        lib.pipe(n, "aluminium", [(0.82, 3.05, z), (1.5, 4.1, z), (2.2, 5.38, z), (4.35, 5.38, z), (5.0, 5.0, z)], 0.035, seg=6, bend=0.4)


ASSETS = {"switchyard": {"fn": switchyard, "ao": 512, "cull_down": ("switchyard",)}}

if __name__ == "__main__":
    lib.main(ASSETS)
