"""Removable North rear adapter. Blender +Z faces out of the AC panel."""
import sys
from math import cos, pi, sin
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
import case_dimensions as d
from common import cylinder, empty, export_glb, material, parse_args, render_preview, reset_scene
from profiles import circle, rect, slab

out, preview = parse_args()
reset_scene()
root = empty('PART_ROOT')
coat = material('Folded steel', (.125, .143, .153), .72, .35)
fastener = material('Thumbscrew graphite', (.135, .145, .151), .76, .31)
w, h = d.PSU_WIDTH, d.PSU_HEIGHT
border, tab = d.PSU_FRAME_BORDER, d.PSU_LEDGE
# In the original rear frame the two recessed screw positions have individual ledges.
fourth_u, third_v = d.PSU_HOLES[-1][0], d.PSU_HOLES[2][1]
opening = [(tab, border), (w-tab, border), (w-tab, tab), (w-border, tab),
           (w-border, h-border), (fourth_u+tab/2, h-border), (fourth_u+tab/2, h-tab),
           (fourth_u-tab/2, h-tab), (fourth_u-tab/2, h-border), (border, h-border),
           (border, third_v+tab/2), (tab, third_v+tab/2), (tab, third_v-tab/2),
           (border, third_v-tab/2), (border, tab), (tab, tab)]
holes = [[d.psu_ac_point(*point) for point in opening]]
holes.extend(circle(*d.psu_ac_point(u, v), d.PSU_FIXING_DIA/2) for u, v in d.PSU_HOLES)
holes.extend(circle(x, 0, d.THUMB_HOLE) for x in (-d.PSU_THUMB_OFFSET, d.PSU_THUMB_OFFSET))
slab('HANDLE_psuBracket.frame', rect(0, 0, w+2*d.PSU_TAB, h+2*border),
     0, d.PSU_FRAME_SKIN, coat, root, holes=holes)
for end, x in [('T', -d.PSU_THUMB_OFFSET), ('B', d.PSU_THUMB_OFFSET)]:
    pivot = empty('PIVOT_psuBracket.thumb'+end, (x, 0, d.PSU_FRAME_SKIN), parent=root)
    pivot['pitchMm'], pivot['turns'] = d.THUMB_PITCH, d.TURNS
    flutes = []
    for i in range(64):
        a = 2*pi*i/64
        r = d.THUMB_RADIUS * (.90 if i%4 == 2 else 1)
        flutes.append((r*cos(a), r*sin(a)))
    head = slab('HANDLE_psuBracket.thumb'+end, flutes, 0, d.THUMB_LENGTH, fastener, pivot, d.THUMB_BEVEL)
    cylinder('Captive shank', d.THUMB_SHAFT, d.PSU_THUMB_SHANK_LEN, (0, 0, -d.PSU_THUMB_SHANK_LEN/2),
             mat=fastener, parent=head)
export_glb(out)
render_preview(preview, (.28, .62, 1.1))
