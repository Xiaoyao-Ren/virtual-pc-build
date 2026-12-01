"""Moulded IEC C13 cord end. The root is the C14 rim when fully seated."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
import case_dimensions as d
from common import cylinder, empty, export_glb, material, parse_args, render_preview, reset_scene
from profiles import rect, rounded, slab

out, preview = parse_args()
reset_scene()
root = empty('PART_ROOT')
rubber = material('C13 black overmould', (.036, .039, .043), roughness=.62)
nylon = material('IEC insulating insert', (.061, .065, .070), roughness=.42)
body = slab('HANDLE_plug.body', rounded(rect(0, 0, 21, 31), 2.8), .25, 27, rubber, root, .6)
sockets = [rect(x, y, 4.35, 2.05) for x, y in d.C14_BLADES]
slab('Three female contact pockets', d.iec_profile(), -d.C13_NOSE_LENGTH, d.C13_NOSE_LENGTH+.25,
     nylon, body, holes=sockets)
cylinder('Cord boot', 4.6, 11, (0, 0, 32.75), mat=rubber, parent=body, sides=16)
for i in range(3):
    cylinder('Flexible boot rib', 6-.40*i, 1.7, (0, 0, 28.6+3.3*i), mat=rubber, parent=body, sides=16)
empty('CABLE_plug.out', (0, 0, 38.25), parent=root)
export_glb(out, keep={'HANDLE_plug.body'})
render_preview(preview, (.95, -.65, -.85))
