"""Four #6-32 flanged hex-head screws with recessed Phillips drives."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
import case_dimensions as d
from common import cylinder, empty, export_glb, material, parse_args, render_preview, reset_scene
from profiles import circle, slab

out, preview = parse_args()
reset_scene()
root = empty('PART_ROOT')
zinc = material('Dark zinc plated steel', (.26, .28, .295), .82, .30)
# Estimated from the North accessory illustration; the bearing face lies on the frame.
flange_radius, flange_thick, hex_radius, head_height, shank_length = 3.7, .55, 3.2, 2.5, 5
cross = [(-.42, 1.8), (.42, 1.8), (.42, .42), (1.8, .42), (1.8, -.42), (.42, -.42),
         (.42, -1.8), (-.42, -1.8), (-.42, -.42), (-1.8, -.42), (-1.8, .42), (-.42, .42)]
for i, (u, v) in enumerate(d.PSU_HOLES, 1):
    pivot = empty(f'PIVOT_psuScrew.{i}', (*d.psu_ac_point(u, v), d.PSU_FRAME_SKIN), parent=root)
    pivot['pitchMm'], pivot['turns'] = d.UNC_PITCH, d.TURNS
    head = slab(f'HANDLE_psuScrew.{i}', circle(0, 0, hex_radius, 6), flange_thick,
                head_height-flange_thick, zinc, pivot, .12, holes=[cross])
    cylinder('Bearing flange', flange_radius, flange_thick, (0, 0, flange_thick/2), mat=zinc, parent=head)
    cylinder('UNC shank', d.SCREW_DIAMETER/2, shank_length, (0, 0, -shank_length/2), mat=zinc, parent=head)
export_glb(out)
render_preview(preview, (.24, .47, .93))
