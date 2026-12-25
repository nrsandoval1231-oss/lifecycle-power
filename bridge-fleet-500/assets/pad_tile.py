"""Concrete pad tile, 20 x 20 ft: top at grade level y = 0, body below, four slabs
separated by a fine joint, with a slight edge bevel."""

import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib

SIZE, GAP, T = 6.096, 0.016, 0.15


def pad_tile(a):
    n = a.node("pad_tile")
    lib.box(n, "aggregate", (0, -T / 2 - 0.02, 0), (SIZE, T - 0.04, SIZE), bevel=0)
    if lib.LO():
        lib.box(n, "concrete", (0, -0.03, 0), (SIZE - GAP, 0.06, SIZE - GAP), bevel=0.015)
        return
    w = SIZE / 2 - GAP
    for x in (-SIZE / 4, SIZE / 4):
        for z in (-SIZE / 4, SIZE / 4):
            lib.box(n, "concrete", (x, -0.03, z), (w, 0.06, w), bevel=0.012)


ASSETS = {"pad_tile": {"fn": pad_tile, "ao": 256, "contact": False, "cull_down": ("pad_tile",)}}

if __name__ == "__main__":
    lib.main(ASSETS)
