import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from am5_dimensions import PWM_RUNNERS_X
from common import box, empty, export_glb, material, parse_args, render_preview, reset_scene
from profiles import rect, rounded, slab

out, preview = parse_args()
reset_scene()
root = empty('PART_ROOT')
resin = material('Black plug nylon', (.035, .037, .041), roughness=.42)
pockets = [rect(i * 2.54, 0, 1.4, 1.7) for i in (-1.5, -.5, .5, 1.5)]
body = slab('HANDLE_plug.body', rounded(rect(0, 0, 10.5, 4.7), .32), 0, 9.7, resin, root, .12, holes=pockets)
for x in PWM_RUNNERS_X:
    box('Key runner', (.72, .75, 7.6), (x, 2.63, 4.0), .12, resin, body)
tin = material('Crimp tin', (.49, .51, .53), .8, .31)
contacts = empty('Crimp contacts', parent=body)
for i in (-1.5, -.5, .5, 1.5):
    x = i * 2.54
    slab('Female terminal', rect(x, 0, 1.30, 1.59), 1.35, 6, tin, contacts,
         holes=[rect(x, 0, .85, .94)])
empty('CABLE_plug.out', (0, 0, 9.7), parent=root)
export_glb(out)
render_preview(preview, (.7, 1, -.8))
