"""Parts shared by the SMT60, M35 and switchyard assets. glTF coordinates, metres."""

import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib
from smt130 import tyre

PI = math.pi


def bed(n, x, z0, z1, half, deck, axles, neck=None, step=0.45):
    """Semitrailer running gear and deck with its top at `deck`. neck = (z_from, z_to,
    top) of a raised gooseneck at one end. axles = axle centres along z."""
    ends = [z0, z1]
    if neck:
        a, b, top = neck
        nz = (a + b) / 2
        lib.box(n, "graphite", (x, top - 0.11, nz), (2 * half, 0.22, b - a))
        joint = a if abs(a - z0) > abs(b - z1) else b
        ends = [z0, a] if joint == a else [b, z1]
        lib.prism(n, "graphite", [(joint - 0.35, deck - 0.5), (joint + 0.35, deck - 0.5), (joint + 0.35, top - 0.02), (joint - 0.35, top - 0.02)], 1.5, plane="zy", at=x)
    d0, d1 = ends
    lib.box(n, "graphite", (x, deck - 0.05, (d0 + d1) / 2), (2 * half - 0.06, 0.09, d1 - d0), bevel=0)
    for s in (-1, 1):
        lib.box(n, "graphite", (x + s * (half - 0.03), deck - 0.1, (d0 + d1) / 2), (0.06, 0.2, d1 - d0))
        lib.box(n, "graphite", (x + s * 0.55, deck - 0.3, (d0 + d1) / 2), (0.14, 0.42, d1 - d0 - 0.4), bevel=0)
        z = d0 + 0.6
        while z < d1 - 0.4:  # reflective marks
            lib.box(n, "aluminium", (x + s * (half - 0.004), deck - 0.1, z), (0.008, 0.07, 0.16), bevel=0, micro=True)
            z += 1.6
    z = d0 + 0.5
    while z < d1 - 0.3:
        lib.box(n, "graphite", (x, deck - 0.16, z), (2 * half - 0.1, 0.12, 0.09), bevel=0, micro=True)
        z += 1.3
    for z in axles:
        for s in (-1, 1):
            if lib.LO():  # one plain drum for the dual pair
                lib.cyl(n, "rubber", (x + s * (half - 0.33), 0.5, z), 0.5, 0.62, axis="x", seg=24, bevel=0)
                lib.cyl(n, "aluminium", (x + s * (half - 0.015), 0.5, z), 0.28, 0.01, axis="x", seg=20, bevel=0)
            else:
                tyre(n, x + s * (half - 0.17), 0.5, z, s, seg=16)
                tyre(n, x + s * (half - 0.49), 0.5, z, s, detail=False, seg=16)
            lib.box(n, "graphite", (x + s * (half - 0.75), 0.75, z), (0.12, 0.45, 0.16), bevel=0)
            lib.box(n, "graphite", (x + s * (half - 0.33), 1.04, z), (0.64, 0.035, 0.98), bevel=0)
        lib.cyl(n, "graphite", (x, 0.5, z), 0.08, 2 * half - 0.5, axis="x", seg=8, bevel=0)
    for z, s in ((z0, -1), (z1, 1)):
        lib.box(n, "graphite", (x, deck - 0.22, z - s * 0.06), (2 * half - 0.1, 0.3, 0.1))
        for dx in (-1, 1):
            lib.box(n, "gold", (x + dx * (half - 0.25), deck - 0.24, z - s * 0.006), (0.18, 0.09, 0.012), bevel=0, micro=True)


def jack(n, x, z, top):
    """Levelling jack with its pad on grade."""
    lib.cyl(n, "graphite", (x, top - 0.28, z), 0.11, 0.56, seg=10, bevel=0)
    lib.cyl(n, "steel_brushed", (x, (top - 0.5) / 2, z), 0.065, top - 0.5, seg=10, bevel=0)
    lib.cyl(n, "graphite", (x, 0.04, z), 0.2, 0.08, seg=14, bevel=0)
    lib.cyl(n, "graphite", (x, 0.12, z), 0.11, 0.08, seg=14, r2=0.08, bevel=0)


def panels(n, mat, x, s, z0, z1, y0, y1, pitch=1.2, trim="navy"):
    """One side wall (outer face at x, outward s = +-1) as separate panels."""
    k = max(1, round((z1 - z0) / pitch))
    w = (z1 - z0) / k
    for i in range(k):
        lib.span(n, mat, (x - s * 0.06, y0, z0 + i * w + 0.008), (x, y1, z0 + (i + 1) * w - 0.008), bevel=0.012)
        if i:
            lib.box(n, trim, (x - s * 0.045, (y0 + y1) / 2, z0 + i * w), (0.05, y1 - y0, 0.024), bevel=0)


def enclosure(n, x, z0, z1, half, y0, y1, mat="blue", trim="navy", pitch=1.2, roof_seams=True):
    """Closed acoustic enclosure: panelled walls, posts, sills, eaves and roof."""
    for s in (-1, 1):
        panels(n, mat, x + s * half, s, z0 + 0.06, z1 - 0.06, y0 + 0.09, y1 - 0.09, pitch, trim)
        for y, h in ((y0 + 0.05, 0.1), (y1 - 0.05, 0.11)):
            lib.box(n, trim, (x + s * (half - 0.025), y, (z0 + z1) / 2), (0.07, h, z1 - z0))
        for z in (z0 + 0.05, z1 - 0.05):
            lib.box(n, trim, (x + s * (half - 0.04), (y0 + y1) / 2, z), (0.1, y1 - y0, 0.1), bevel=0.018)
    for z, s in ((z0, -1), (z1, 1)):
        k = max(1, round(2 * half / 1.1))
        w = (2 * half - 0.12) / k
        for i in range(k):
            a = x - half + 0.06 + i * w
            lib.span(n, mat, (a + 0.008, y0 + 0.09, z - s * 0.06), (a + w - 0.008, y1 - 0.09, z - s * 0.008), bevel=0.012)
        for y in (y0 + 0.05, y1 - 0.05):
            lib.box(n, trim, (x, y, z - s * 0.04), (2 * half - 0.1, 0.1, 0.08), bevel=0)
    k = max(1, round((z1 - z0) / 1.5))
    for i in range(k):
        a = z0 + (z1 - z0) * i / k
        lib.span(n, mat, (x - half + 0.02, y1 - 0.06, a + 0.008), (x + half - 0.02, y1, a + (z1 - z0) / k - 0.008), bevel=0.012)
    if roof_seams:
        z = z0 + 0.35
        while z < z1 - 0.2:
            lib.box(n, "blue_deep" if mat in ("blue", "wrap") else "white_dark", (x, y1 + 0.008, z), (2 * half - 0.3, 0.018, 0.06), bevel=0, micro=True)
            z += 0.75
    for z in (z0 + 0.4, z1 - 0.4):
        for s in (-1, 1):
            lib.box(n, "graphite", (x + s * (half - 0.16), y1 + 0.025, z), (0.16, 0.05, 0.2), bevel=0, micro=True)


def doors(n, x, half, z_list, y, w=0.85, h=2.0, panel="blue", trim="navy", sides=(-1, 1), window=False):
    for s in sides:
        for i, z in enumerate(z_list):
            lib.door(n, (x + s * half, y, z), "+x" if s > 0 else "-x", w, h, panel=panel, trim=trim, handle_side=1 if i % 2 else -1, window=window)


def vents(n, x, half, z, y, w, h, sides=(-1, 1), frame="navy", pitch=0.13):
    for s in sides:
        lib.louvres(n, (x + s * half, y, z), "+x" if s > 0 else "-x", w, h, pitch, frame=frame, depth=0.05)


def rail(n, pts, height=1.05, spacing=1.3):
    lib.handrail(n, pts, height=height, spacing=spacing, r=0.022, toe=False)


def flange_band(n, x, y, z, sx, sz, t=0.07, mat="steel_brushed"):
    lib.box(n, mat, (x, y, z), (sx + 0.1, t, sz + 0.1), bevel=0.012)


def filter_house(n, x, z0, z1, core, hood, y0, y1, tiers=3, mat="white"):
    """Inlet filter house: core box with stacked weather hoods on both sides."""
    zc, zl = (z0 + z1) / 2, z1 - z0
    lib.span(n, mat, (x - core, y0, z0), (x + core, y1 - 0.08, z1), bevel=0.04)
    lib.span(n, "white_dark", (x - core - 0.03, y1 - 0.08, z0 - 0.03), (x + core + 0.03, y1, z1 + 0.03), bevel=0.015)
    lib.span(n, "graphite", (x - core - 0.03, y0, z0 - 0.02), (x + core + 0.03, y0 + 0.12, z1 + 0.02), bevel=0.015)
    th = (y1 - y0 - 0.3) / tiers
    k = max(1, round(zl / (2.9 if lib.LO() else 1.45)))
    for s in (-1, 1):
        for t in range(tiers):
            a = y0 + 0.18 + t * th
            face = x + s * core
            tip = x + s * (core + hood)
            top = [(face - s * 0.02, a + th - 0.02), (tip, a + th * 0.42), (tip, a + th * 0.34), (face - s * 0.02, a + th - 0.13)]
            lib.prism(n, mat, top, zl - 0.1, plane="xy", at=zc, bevel=0 if lib.LO() else 0.008)
            filt = [(face, a + 0.04), (tip - s * 0.08, a + th * 0.36), (tip - s * 0.14, a + th * 0.34), (face, a)]
            lib.prism(n, "louver", filt, zl - 0.22, plane="xy", at=zc, bevel=0)
            lib.box(n, "rack", (face + s * 0.006, a + th * 0.45, zc), (0.012, th * 0.7, zl - 0.2), bevel=0)
        for i in range(k + 1):  # divider cheeks
            z = z0 + 0.07 + i * (zl - 0.14) / k
            cheek = [(x + s * core, y0 + 0.14)]
            for t in range(tiers):
                a = y0 + 0.18 + t * th
                cheek += [(x + s * (core + 0.06), a), (x + s * (core + hood - 0.02), a + th * 0.38), (x + s * (core + 0.06), a + th - 0.04)]
            cheek += [(x + s * core, y1 - 0.14)]
            lib.prism(n, mat, cheek, 0.045, plane="xy", at=z, bevel=0)
