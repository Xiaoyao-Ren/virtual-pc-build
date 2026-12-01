"""HDMI Type A cable head. The shell is hollow to receive the receptacle tongue."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
import case_dimensions as d
from common import cylinder, empty, export_glb, material, parse_args, render_preview, reset_scene
from profiles import rect, rounded, slab

out, preview = parse_args()
reset_scene()
root = empty('PART_ROOT')
jacket = material('HDMI charcoal overmould', (.047, .051, .057), roughness=.50)
shield = material('Shield nickel', (.47, .50, .53), .85, .31)
insert = material('Contact carrier', (.081, .078, .073))
body = slab('HANDLE_plug.body', rounded(rect(0, 0, 17, 8.2), 1.32), .25, 18, jacket, root, .40)
shell = d.hdmi_profile()
inner = d.hdmi_profile(-.28)
slab('Nickel shell', shell, -d.HDMI_NOSE_LENGTH, d.HDMI_NOSE_LENGTH+.25, shield, body, holes=[inner])
slab('Tongue guide', inner, -d.HDMI_NOSE_LENGTH+.25, d.HDMI_NOSE_LENGTH, insert, body,
     holes=[rect(0, .35, 12.5, 1.22)])
cylinder('Strain relief', 3.45, 8, (0, 0, 22.25), mat=jacket, parent=body, sides=16)
for h in (20, 22.5):
    cylinder('Boot rib', 3.9, 1.15, (0, 0, h), mat=jacket, parent=body, sides=16)
empty('CABLE_plug.out', (0, 0, 26.25), parent=root)
export_glb(out, keep={'HANDLE_plug.body'})
render_preview(preview, (.62, -1, -.78))
