"""Thermalright C backplate, four captive sliders shown at the outer 1700 stop."""
import sys
from math import hypot, sqrt
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from common import empty, export_glb, material, parse_args, render_preview, reset_scene
from profiles import circle, patches, rect, slab

out, preview = parse_args()
reset_scene()
root = empty('PART_ROOT')
nylon = material('C back plate black nylon', (.05, .055, .061), .03, .47)
slider = material('Captive slider', (.105, .112, .116), .08)
steel = material('Threaded sliding captive bush', (.51, .54, .56), .78, .34)
outer = [(-44,-39),(-39,-44),(-22,-33),(22,-33),(39,-44),(44,-39),(33,-22),(33,22),
         (44,39),(39,44),(22,33),(-22,33),(-39,44),(-44,39),(-33,22),(-33,-22)]
travel = hypot(1.5, 1.5)  # 75 mm to 78 mm hole pattern, along a diagonal


def corner_profile(sx, sy, points):
    # u goes out along the track, v across it. Zero is the outer (1700) stop.
    return [(39*sx + (sx*u - sy*v)/sqrt(2), 39*sy + (sy*u + sx*v)/sqrt(2)) for u, v in points]


corners = [(sx, sy) for sx in (-1, 1) for sy in (-1, 1)]
slot = rect(-travel/2, 0, travel+4.3, 4.3)
window = [(-20,-25.5), (20,-25.5), (24,-21.5), (24,21.5), (20,25.5), (-20,25.5), (-24,21.5), (-24,-21.5)]
body = slab('HANDLE_aio.backplate', outer, -2.5, 2, nylon, root,
            holes=[window] + [corner_profile(sx, sy, slot) for sx, sy in corners])
for sx, sy in corners:
    x, y = sx*39, sy*39
    for v in (-3.6, 3.6):
        slab('Guide rail', corner_profile(sx, sy, rect(-travel/2, v, 9.3, .8)), -3.95, 1.45, nylon, body)
    bush = circle(x, y, 2, 8)
    slab('Square slider', corner_profile(sx, sy, rect(0, 0, 6.6, 6.2)), -4.25, 1.75, slider, body,
         holes=[bush])
    slab('Slider bushing', bush, -4.25, 6.95, steel, body, holes=[circle(x, y, 1.77, 8)])
    marks = [corner_profile(sx, sy, rect(u, 3.6, .38, .75)) for u in (0, -travel)]
    patches('115X and 1700 detent marks', [[(a, b, -3.96) for a, b in reversed(mark)] for mark in marks], steel, body)
export_glb(out)
render_preview(preview, (.58, -.72, -1.5))
