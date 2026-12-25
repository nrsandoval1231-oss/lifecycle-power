#!/usr/bin/env python3
"""Draws the Life Cycle Power wraps as clean, deterministic artwork.

    python wrap_art.py --raw DIR smt60 smt130 m35

Writes <name>_wrap.webp and <name>_lo_wrap.webp into DIR. Needs Pillow and
numpy (build time only). The layout is wrap_layout.py; every feature below is
given in the model's own z and y (metres) so it lines up with the doors.
"""

import argparse
import os
import random
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

import wrap_glyphs as glyphs
from wrap_layout import LAYOUT

SS = 2  # supersampling
LIMITS = {"": 350_000, "_lo": 110_000}
WHITE, GOLD, BLUE_TEXT, CYAN = "#eef1f5", "#f0b62a", "#3f9bf0", "#5fd8ff"


def rgb(h):
    return tuple(int(h[i : i + 2], 16) for i in (1, 3, 5))


# ------------------------------------------------------------ glyph rendering
def text_mask(string, font, cap, track=0.12, squeeze=1.0, width=None):
    """Mask of a string with cap height `cap` px; width forces the total width."""
    k = cap / 100.0
    advance = [font[c][0] + track * 100 for c in string]
    natural = (sum(advance) - track * 100) * k
    sx = k * (width / natural if width else squeeze)
    total = (sum(advance) - track * 100) * sx
    pad = int(cap * 0.2) + 2
    mask = Image.new("L", (int(total) + 2 * pad, int(cap * 1.04) + 2 * pad), 0)
    x = pad
    for c, adv in zip(string, advance):
        w, steps = font[c]
        gw = int((w + 30) * sx) + 2
        glyph = Image.new("L", (gw, mask.height), 0)
        d = ImageDraw.Draw(glyph)
        ox = 15 * sx
        for pts, ink in steps:
            d.polygon([(ox + px * sx, pad + py * k) for px, py in pts], fill=255 * ink)
        region = (int(x - ox), 0, int(x - ox) + gw, mask.height)
        mask.paste(ImageChops.lighter(mask.crop(region), glyph), region[:2])
        x += adv * sx
    return mask, pad


def logo_mask(d):
    """Stacked logo for an emblem of diameter d px: emblem, LIFE CYCLE, -POWER-.
    Returns the mask; the emblem is centred at its top."""
    W, H = int(d * 2.2), int(d * 1.86)
    mask = Image.new("L", (W, H), 0)
    r = d / 2
    disc = Image.new("L", (W, H), 0)
    draw = ImageDraw.Draw(disc)
    for pts, ink in glyphs.emblem():
        draw.polygon([(W / 2 + x * r, r + y * r) for x, y in pts], fill=255 * ink)
    mask = ImageChops.lighter(mask, disc)

    def put(string, top, cap, width):
        m, pad = text_mask(string, glyphs.ROMAN, cap, track=0.07, width=width)
        box = (int(W / 2 - width / 2) - pad, int(top) - pad)
        region = box + (box[0] + m.width, box[1] + m.height)
        mask.paste(ImageChops.lighter(mask.crop(region), m), box)

    put("LIFE CYCLE", d * 1.09, d * 0.30, d * 2.06)
    put("POWER", d * 1.52, d * 0.225, d * 0.98)
    draw = ImageDraw.Draw(mask)
    y = d * 1.52 + d * 0.115
    for x0, x1 in ((-1.03, -0.61), (0.61, 1.03)):
        draw.rectangle([W / 2 + x0 * d, y - d * 0.012, W / 2 + x1 * d, y + d * 0.012], fill=255)
    return mask


# ------------------------------------------------------------ view canvas
class Canvas:
    """One view of wrap_layout, painted in the model's own coordinates."""

    def __init__(self, view, scale=SS):
        self.kind = view["kind"]
        x, y, w, h = view["rect"]
        self.rect = view["rect"]
        self.s0, self.s1 = view["s"]
        self.t0, self.t1 = view["t"]
        self.w, self.h = w * scale, h * scale
        self.ppm = self.w / (self.s1 - self.s0)
        self.vpm = self.h / (self.t1 - self.t0)
        self.img = Image.new("RGB", (self.w, self.h))
        # sign of s against the model coordinate used along the view
        self.sign = -1 if self.kind in ("px", "rear", "top-x") else 1

    def px(self, a, b):
        """a is z on side and roof views, x on end views; b is y, or x on roofs."""
        s = a * self.sign
        t = b * (-1 if self.kind == "top-x" else 1)
        return ((s - self.s0) * self.ppm, (self.t1 - t) * self.vpm)

    def bands(self, stops):
        """Horizontal colour ramp: [(a, colour), ...] in model coordinates."""
        pts = sorted((self.px(a, 0)[0], rgb(c)) for a, c in stops)
        x = np.arange(self.w)
        row = np.stack([np.interp(x, [p[0] for p in pts], [p[1][i] for p in pts]) for i in range(3)], axis=1)
        self.img = Image.fromarray(np.repeat(row[None, :, :], self.h, axis=0).astype(np.uint8))

    def shade(self, top=1.08, bottom=0.86):
        """Gentle top-to-bottom gradient, so large fields are not flat."""
        k = np.linspace(top, bottom, self.h)[:, None, None]
        a = np.asarray(self.img, dtype=np.float32) * k
        self.img = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))

    def mask(self, polys=(), lines=(), width=0.02):
        m = Image.new("L", (self.w, self.h), 0)
        d = ImageDraw.Draw(m)
        for p in polys:
            d.polygon([self.px(*q) for q in p], fill=255)
        for line in lines:
            pts = [self.px(*q) for q in line]
            d.line(pts, fill=255, width=max(1, int(width * self.ppm)), joint="curve")
        return m

    def fill(self, mask, colour, opacity=1.0):
        if opacity < 1:
            mask = mask.point(lambda v: int(v * opacity))
        self.img.paste(Image.new("RGB", self.img.size, rgb(colour)), (0, 0), mask)

    def glow(self, mask, colour, radius, gain=1.0):
        """Screen a blurred copy of mask, tinted, over the artwork."""
        small = mask.resize((self.w // 2, self.h // 2), Image.BILINEAR)
        small = small.filter(ImageFilter.GaussianBlur(max(1.0, radius * self.ppm / 2)))
        soft = small.resize(mask.size, Image.BILINEAR).point(lambda v: min(255, int(v * gain)))
        layer = Image.composite(Image.new("RGB", self.img.size, rgb(colour)), Image.new("RGB", self.img.size), soft)
        self.img = ImageChops.screen(self.img, layer)

    def rect_(self, a0, a1, b0, b1, colour, opacity=1.0):
        self.fill(self.mask([[(a0, b0), (a1, b0), (a1, b1), (a0, b1)]]), colour, opacity)

    def seams(self, zs, b0, b1, colour="#05070d", opacity=0.45):
        self.fill(self.mask(lines=[[(z, b0), (z, b1)] for z in zs], width=0.022), colour, opacity)

    def metal(self, polys, stops):
        """Fill polygons with a smooth top-to-bottom gradient: stops = [(0..1, colour)]."""
        mask = self.mask(polys)
        box = mask.getbbox()
        if not box:
            return
        h = box[3] - box[1]
        t = np.clip((np.arange(self.h) - box[1]) / max(h - 1, 1), 0, 1)
        row = np.stack([np.interp(t, [p for p, _ in stops], [rgb(c)[i] for _, c in stops]) for i in range(3)], axis=1)
        layer = Image.fromarray(np.repeat(row[:, None, :], self.w, axis=1).astype(np.uint8))
        self.img.paste(layer, (0, 0), mask)

    def machinery(self, shapes, parts=()):
        """A grey equipment silhouette edged with a cyan glow, with its large
        forms drawn on it in order."""
        body = self.mask(shapes)
        rim = ImageChops.subtract(body.filter(ImageFilter.MaxFilter(int(0.05 * self.ppm) | 1)), body)
        self.glow(body, "#2f8cff", 0.11, 1.4)
        self.glow(rim, CYAN, 0.05, 2.6)
        self.metal(shapes, SHELL)
        self.fill(rim, "#d2f6ff")
        for kind, *args in parts:
            getattr(self, "part_" + kind)(*args)

    def edge(self, pts, colour="#4a525e", width=0.018):
        self.fill(self.mask(lines=[list(pts) + [pts[0]]], width=width), colour, 0.8)

    def part_box(self, a0, a1, b0, b1, stops=None):
        """Flat casing: soft shading, lit top edge, shadowed bottom edge."""
        self.metal([rect(a0, a1, b0, b1)], stops or PANEL)
        self.edge(rect(a0, a1, b0, b1))
        self.fill(self.mask(lines=[[(a0, b1 - 0.03), (a1, b1 - 0.03)]], width=0.022), "#e8ecf1", 0.8)

    def part_cone(self, a0, lo0, hi0, a1, lo1, hi1):
        """Round casing seen from the side, tapering from a0 to a1."""
        pts = [(a0, lo0), (a0, hi0), (a1, hi1), (a1, lo1)]
        self.metal([pts], ROUND)
        self.edge(pts)

    def part_cyl(self, a0, a1, b0, b1):
        self.part_cone(a0, b0, b1, a1, b0, b1)

    def part_flange(self, a, b0, b1, w=0.11):
        """Bolted ring joint: a narrow proud band with a row of bolt heads."""
        self.part_cyl(a - w / 2, a + w / 2, b0, b1)
        n = max(3, int((b1 - b0) / 0.17))
        for i in range(n):
            self.part_bolt(a, b0 + (b1 - b0) * (i + 0.5) / n, 0.022)

    def part_bolt(self, a, b, r=0.03):
        x, y = self.px(a, b)
        d = ImageDraw.Draw(self.img)
        rx = r * self.ppm
        d.ellipse([x - rx, y - rx, x + rx, y + rx], fill=rgb("#3f4753"))
        d.ellipse([x - rx * 0.6, y - rx * 0.7, x + rx * 0.3, y + rx * 0.2], fill=rgb("#cfd5dd"))

    def part_joint(self, a, b0, b1):
        """Vertical panel joint."""
        for d in (-0.03, 0.03):
            self.fill(self.mask(lines=[[(a + d, b0), (a + d, b1)]], width=0.018), "#454d59", 0.85)

    def part_cover(self, a, b, r=0.13):
        """Round inspection cover with two bolts."""
        ring = [(a + r * np.cos(t), b + r * np.sin(t)) for t in np.linspace(0, 2 * np.pi, 32)]
        self.metal([ring], PANEL)
        self.edge(ring, width=0.022)
        for d in (-0.45, 0.45):
            self.part_bolt(a, b + d * r, 0.028)

    def lightning(self, a0, b0, a1, b1, seed, strands=4, spread=0.45):
        """Branching discharge between two points, with glows at both ends."""
        rng = random.Random(seed)

        def jag(p, q, amp, depth):
            if depth == 0:
                return [p, q]
            mid = ((p[0] + q[0]) / 2 + rng.uniform(-amp, amp) * 0.4, (p[1] + q[1]) / 2 + rng.uniform(-amp, amp))
            return jag(p, mid, amp * 0.55, depth - 1)[:-1] + jag(mid, q, amp * 0.55, depth - 1)

        main, fine = [], []
        for _ in range(strands):
            path = jag((a0, b0), (a1, b1), spread, 6)
            main.append(path)
            for _ in range(5):
                i = rng.randrange(4, len(path) - 4)
                p = path[i]
                step = (a1 - a0) * rng.uniform(0.08, 0.22)
                fine.append(jag(p, (p[0] + step, p[1] + rng.uniform(-spread, spread)), spread * 0.35, 4))
        core = self.mask(lines=main, width=0.022)
        twigs = self.mask(lines=fine, width=0.011)
        both = ImageChops.lighter(core, twigs)
        self.glow(both, "#1f6dff", 0.09, 3.0)
        self.glow(both, CYAN, 0.03, 2.0)
        self.fill(twigs, "#bfe4ff", 0.85)
        self.fill(core, "#f4fbff")
        for a, b in ((a0, b0), (a1, b1)):
            spot = Image.new("L", (self.w, self.h), 0)
            x, y = self.px(a, b)
            r = 0.14 * self.ppm
            ImageDraw.Draw(spot).ellipse([x - r, y - r, x + r, y + r], fill=255)
            self.glow(spot, "#3d9bff", 0.2, 2.4)
            self.glow(spot, "#ffffff", 0.07, 1.8)

    def stamp(self, mask, x, y, colour, turn=0):
        """Put a mask with its centre at pixel (x, y), upright on screen unless turned."""
        if turn:
            mask = mask.rotate(turn, expand=True, resample=Image.BICUBIC)
        full = Image.new("L", self.img.size, 0)
        full.paste(mask, (int(x - mask.width / 2), int(y - mask.height / 2)))
        self.fill(full, colour)

    def text(self, string, a, b, cap, colour, font=None, squeeze=1.0, width=None, turn=0, track=0.12):
        """Centred on (a, b); cap height and width in metres."""
        mask, _ = text_mask(string, font or glyphs.SANS, cap * self.vpm, track, squeeze * self.ppm / self.vpm,
                            width * self.ppm if width else None)
        self.stamp(mask, *self.px(a, b), colour, turn)

    def logo(self, a, b_top, d, colour=WHITE, turn=0):
        """Stacked logo, emblem diameter d metres, emblem top at b_top."""
        m = logo_mask(int(d * self.vpm))
        if self.ppm != self.vpm:
            m = m.resize((max(1, int(m.width * self.ppm / self.vpm)), m.height), Image.LANCZOS)
        x, y = self.px(a, b_top)
        if turn:
            self.stamp(m, x, y, colour, turn)
        else:
            self.stamp(m, x, y + m.height / 2, colour)

    def done(self, atlas):
        x, y, w, h = self.rect
        atlas.paste(self.img.resize((w, h), Image.LANCZOS), (x, y))


def rect(a0, a1, b0, b1):
    return [(a0, b0), (a1, b0), (a1, b1), (a0, b1)]


# shading of the equipment graphics, top to bottom
SHELL = [(0, "#aab3bf"), (0.45, "#98a1ad"), (1, "#6f7885")]
PANEL = [(0, "#d3d8df"), (0.5, "#b6bdc7"), (1, "#8d96a2")]
DARK = [(0, "#8b94a1"), (1, "#565e6a")]
ROUND = [(0, "#646c79"), (0.24, "#e6eaef"), (0.5, "#b9c0c9"), (0.82, "#79828e"), (1, "#4f5763")]


# ------------------------------------------------------------ SMT60
def smt60_side(c):
    c.bands([(8.6, "#0c1024"), (5.6, "#111736"), (3.4, "#17286a"), (1.4, "#1d46b0"), (-2.0, "#2760d8"), (-8.6, "#2f6fe4")])
    c.shade()
    c.seams((5.38, 4.32, 2.82, -4.78, -6.68), 1.1, 4.27)
    # grey equipment behind the doors, running to the rear
    shapes = [
        [(2.95, 1.35), (2.95, 2.45), (2.72, 2.45), (2.72, 3.72), (2.42, 3.72), (2.42, 3.35), (1.7, 3.35), (1.7, 1.35)],
        rect(1.85, 0.55, 1.28, 2.78),
        rect(0.7, -0.45, 1.28, 2.62),
        rect(-0.45, -1.9, 1.28, 2.3),
        [(-1.7, 1.28), (-1.7, 2.15), (-2.3, 2.15), (-2.3, 2.5), (-2.8, 2.5), (-2.8, 2.25), (-3.4, 2.25), (-3.4, 2.55),
         (-4.3, 2.55), (-4.3, 2.3), (-5.0, 2.3), (-6.6, 3.0), (-7.55, 3.05), (-7.7, 2.5), (-6.2, 1.75), (-5.6, 1.28)],
    ]  # fmt: skip
    parts = [
        # filter column, intake drum, turbine, generator, exhaust diffuser
        ("box", 2.35, 1.95, 1.45, 3.5), ("cover", 2.15, 3.05, 0.12),
        ("cyl", 1.7, 0.75, 1.55, 2.6), ("flange", 1.62, 1.5, 2.66), ("flange", 0.72, 1.5, 2.66),
        ("cone", 0.65, 1.6, 2.5, -0.35, 1.78, 2.32), ("flange", 0.12, 1.66, 2.45), ("flange", -0.42, 1.6, 2.5),
        ("box", -0.55, -1.85, 1.42, 2.18), ("joint", -0.98, 1.48, 2.12), ("joint", -1.42, 1.48, 2.12),
        ("cyl", -2.0, -4.5, 1.6, 2.42), ("flange", -2.05, 1.5, 2.5), ("flange", -3.25, 1.54, 2.46), ("flange", -4.5, 1.5, 2.52),
        ("cone", -4.56, 1.55, 2.45, -6.7, 2.1, 2.95), ("flange", -5.6, 1.82, 2.68, 0.09),
        ("box", -6.75, -7.55, 2.2, 2.98),
        ("box", 1.7, -5.5, 1.3, 1.42, DARK),
    ]  # fmt: skip
    c.machinery(shapes, parts)
    c.lightning(5.62, 2.2, 2.98, 2.18, seed=60, strands=5, spread=0.42)
    c.text("WE DELIVER", 7.3, 3.84, 0.42, BLUE_TEXT, width=1.05)
    c.logo(6.62, 3.25, 0.83)
    c.text("LIFECYCLEPOWER.COM", 4.25, 3.87, 0.24, GOLD, width=1.0)


def smt60_front(c):
    c.bands([(-1.3, "#0e1330"), (-0.5, "#101738"), (-0.49, "#18307c"), (0.45, "#1c3f9c"), (0.46, "#2a66d6"), (1.3, "#2f70e0")])
    c.shade()
    c.seams((-0.5, 0.46), 1.1, 4.27)
    c.logo(-0.92, 2.98, 0.28)
    c.text("LIFECYCLEPOWER.COM", 0.82, 3.3, 0.12, GOLD, width=0.72)


def smt60_rear(c):
    c.bands([(-1.3, "#2457c4"), (1.3, "#2f6fe4")])
    c.shade()
    c.seams((-0.6, 0.6), 1.1, 4.27)


# ------------------------------------------------------------ SMT130
TURBINE_BANDS = [(13.5, "#2262ae"), (10.45, "#2262ae"), (10.4, "#1f4f98"), (8.9, "#2056a4"), (8.85, "#1a6cc4"),
                 (6.4, "#1b78cc"), (6.35, "#1c97d4"), (3.0, "#20a6dc"), (2.95, "#25b2e0"), (-0.1, "#27b4e0")]  # fmt: skip
GEN_BANDS = [(0.0, "#25b0de"), (-2.9, "#21a0d8"), (-2.95, "#1a82cc"), (-6.0, "#1c74c2"), (-6.05, "#2264b4"),
             (-8.6, "#2560ac"), (-8.65, "#1d4c92"), (-9.6, "#19407e"), (-9.65, "#132e66"), (-13.2, "#0f2456")]  # fmt: skip


def smt130_turbine(c):
    c.bands(TURBINE_BANDS)
    c.shade()
    c.seams((10.42, 8.87, 6.37, 2.97, 1.3), 1.6, 4.3)
    # navy panel at the tractor end
    c.rect_(13.22, 10.68, 1.8, 3.9, "#06143a")
    c.logo(11.93, 3.9, 0.62)
    c.text("LIFECYCLEPOWER.COM", 11.93, 2.0, 0.24, WHITE, width=2.2)
    # cutaway door and the turbine behind it
    c.machinery([rect(8.45, 7.2, 1.75, 3.45)], [
        ("box", 8.3, 7.35, 1.9, 3.3), ("cyl", 8.05, 7.55, 2.2, 3.05), ("flange", 7.55, 2.12, 3.13), ("flange", 8.05, 2.12, 3.13),
    ])  # fmt: skip
    # turbine casing: intake bell, compressor, combustor, turbine, diffuser
    c.machinery(
        [[(6.3, 1.9), (6.3, 3.1), (5.4, 3.3), (4.3, 3.1), (3.4, 3.35), (2.3, 3.2), (1.4, 2.95), (0.1, 2.8), (0.1, 2.1), (1.4, 2.0), (2.4, 1.72), (5.4, 1.75)]],
        [("box", 6.1, 0.4, 1.72, 1.92, DARK),
         ("cone", 6.2, 2.0, 3.05, 5.4, 2.15, 2.95), ("cone", 5.4, 1.95, 3.2, 3.6, 2.15, 2.95),
         ("flange", 5.4, 1.9, 3.26), ("flange", 4.75, 2.02, 3.1, 0.07), ("flange", 4.2, 2.08, 3.04, 0.07),
         ("cyl", 3.6, 2.5, 1.95, 3.22), ("flange", 3.6, 1.88, 3.28), ("flange", 2.5, 1.88, 3.28),
         ("cone", 2.5, 2.05, 3.05, 1.4, 2.12, 2.9), ("flange", 1.4, 2.04, 2.96),
         ("cyl", 1.4, 0.15, 2.3, 2.68), ("flange", 0.6, 2.22, 2.76, 0.09),
         ("cover", 3.05, 2.55, 0.15)],
    )  # fmt: skip


def smt130_gen(c):
    c.bands(GEN_BANDS)
    c.shade()
    c.seams((-2.92, -6.02, -8.62, -9.62), 1.6, 4.3)
    # shaft, generator with its bolted end bells, coupling and exciter
    c.machinery(
        [rect(0.02, -2.0, 1.55, 3.45), [(0.4, 2.3), (0.4, 2.7), (0.02, 2.85), (0.02, 2.15)],
         [(-2.0, 1.9), (-2.0, 3.1), (-2.3, 3.0), (-2.75, 2.75), (-3.38, 2.75), (-3.38, 2.0), (-2.75, 2.0), (-2.3, 1.9)]],
        [("cyl", 0.4, 0.0, 2.34, 2.66), ("flange", 0.16, 2.24, 2.76, 0.09),
         ("box", -0.3, -1.72, 1.82, 3.36), ("joint", -0.77, 1.88, 3.3), ("joint", -1.25, 1.88, 3.3),
         ("box", -0.42, -1.6, 2.02, 2.34), ("box", 0.0, -2.0, 1.58, 1.84, DARK),
         ("cone", 0.0, 1.95, 3.25, -0.3, 1.78, 3.42), ("flange", -0.3, 1.76, 3.44, 0.12),
         ("cone", -1.72, 1.78, 3.42, -2.0, 1.95, 3.25), ("flange", -1.72, 1.76, 3.44, 0.12),
         ("cone", -2.0, 2.0, 3.05, -2.55, 2.25, 2.75), ("flange", -2.55, 2.15, 2.85, 0.1),
         ("cyl", -2.6, -2.8, 2.3, 2.7), ("box", -2.8, -3.34, 2.06, 2.7), ("cover", -3.07, 2.38, 0.14),
         *[("cover", z, y, 0.09) for z in (-0.16, -0.9, -1.38) for y in (3.14, 2.0)]],
    )  # fmt: skip
    c.lightning(-3.4, 2.55, -6.62, 2.75, seed=131, strands=4, spread=0.4)
    c.lightning(-9.1, 2.7, -11.75, 2.45, seed=132, strands=3, spread=0.4)
    c.text("LIFECYCLEPOWER.COM", -5.0, 3.86, 0.2, GOLD, width=1.3)
    c.logo(-7.85, 3.72, 0.9)
    c.text("WE DELIVER", -10.2, 3.82, 0.44, "#45b4f4", width=1.2)


def smt130_roof(c):
    # roof art reads from the far side: s runs along z, x up the artwork
    c.bands([(0.0, "#3bb6e2"), (-3.0, "#2f9ed8"), (-6.0, "#2b84c8"), (-9.0, "#2a6cae"), (-13.2, "#1f4a86")])
    c.text("PIPELINE TO POWERLINE", -4.55, -1.2, 0.8, WHITE, width=6.6)
    c.text("WE DELIVER", -2.7, -1.98, 0.28, GOLD, width=1.7)
    c.text("FROM", -7.4, -0.42, 0.28, GOLD, width=0.75)
    # logo lying along the roof, its head toward the red end
    c.logo(-10.9, -1.15, 1.25, turn=90)


PAINT = {
    "smt60": [{"px": smt60_side, "mx": smt60_side, "front": smt60_front, "rear": smt60_rear}],
    "smt130": [{"px": smt130_turbine, "mx": smt130_turbine}, {"px": smt130_gen, "mx": smt130_gen, "top": smt130_roof}],
}


# ------------------------------------------------------------ M35
M35_RAMP = [(17.0, "#08163c"), (9.0, "#10286a"), (2.0, "#1c56b4"), (-6.0, "#1f86d0"), (-17.0, "#22a6dc")]


def m35_turbine(c):
    c.bands(M35_RAMP)
    c.shade()
    c.lightning(2.5, 2.5, 6.9, 2.4, seed=35, strands=4, spread=0.35)
    c.logo(5.2, 4.76, 0.4)
    c.text("LIFECYCLEPOWER.COM", 1.3, 4.38, 0.24, GOLD, width=2.6)


def m35_generator(c):
    c.bands(M35_RAMP)
    c.shade()
    c.lightning(-14.6, 2.6, -9.7, 2.7, seed=36, strands=4, spread=0.4)
    c.logo(-8.35, 4.3, 1.1)
    c.text("LIFECYCLEPOWER.COM", -3.1, 4.22, 0.2, GOLD, width=2.0)
    c.text("WE DELIVER", -13.5, 4.22, 0.28, WHITE, width=1.4)


def m35_control(c):
    c.bands(M35_RAMP)
    c.shade()
    c.logo(6.55, 3.95, 0.92)


PAINT["m35"] = [{"px": f, "mx": f} for f in (m35_turbine, m35_generator, m35_control)]


# ------------------------------------------------------------ output
def encode(atlas, path, limit):
    for quality in (88, 82, 76, 70, 62, 54, 46, 38):
        atlas.save(path, "WEBP", quality=quality, method=6)
        if os.path.getsize(path) <= limit:
            return quality
    raise SystemExit(f"Error: {path} is over {limit} bytes at quality 38")


def paint(name):
    layout = LAYOUT[name]
    painters = PAINT[name]
    atlas = Image.new("RGB", layout["size"], rgb("#14367e"))
    for body, funcs in zip(layout["bodies"], painters):
        for key, view in body["views"].items():
            canvas = Canvas(view)
            funcs[key](canvas)
            canvas.done(atlas)
    return atlas


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--raw", required=True)
    p.add_argument("names", nargs="+")
    args = p.parse_args()
    for name in args.names:
        atlas = paint(name)
        for suffix, limit in LIMITS.items():
            img = atlas if not suffix else atlas.resize((atlas.width // 2, atlas.height // 2), Image.LANCZOS)
            path = os.path.join(args.raw, f"{name}{suffix}_wrap.webp")
            q = encode(img, path, limit)
            print(f"ASSET {name}{suffix}_wrap: {img.width}x{img.height}, {os.path.getsize(path)} B at quality {q}")


if __name__ == "__main__":
    main()
