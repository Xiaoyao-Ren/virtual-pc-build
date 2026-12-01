"""A portable five-hole AC outlet on the bench with the wall end already connected."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from common import cylinder, empty, export_glb, material, parse_args, render_preview, reset_scene
from profiles import rect, rounded, slab

out, preview = parse_args()
reset_scene()
root = empty('PART_ROOT')
ivory = material('Outlet ivory', (.71, .70, .65), roughness=.41)
shadow = material('Socket recess', (.05, .05, .046), roughness=.70)
black = material('Fixed mains plug', (.045, .048, .051), roughness=.52)
outline = rounded(rect(0, 0, 80, 80), 5)
slab('Base', outline, -20, 17, ivory, root, 1)
holes = [rect(x, 21, 2.35, 10.5) for x in (-6.5, 6.5)]
slab('Face plate', outline, -3, 3, ivory, root, .55, holes=holes)
for x in (-6.5, 6.5):
    slab('Contact recess', rect(x, 21, 2.35, 10.5), -2.9, .2, shadow, root)
# The three-pin socket is occupied. The straight cable segment exits its elbow towards the PC.
slab('Socket surround', rounded(rect(0, -8, 39, 34), 5), 0, 1.4, ivory, root, .45)
slab('Seated mains elbow', rounded(rect(0, -8, 31, 27), 5), 1.4, 16, black, root, 1.2)
cylinder('Cable boot', 4.5, 14, (20, -8, 9), (0, 90, 0), black, root, sides=16)
empty('CABLE_outlet.out', (27, -8, 9), (0, 90, 0), root)
export_glb(out)
render_preview(preview, (.58, -.78, 1.45))
