import sys
from pathlib import Path
from math import radians

from mathutils import Matrix

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from common import box, cylinder, empty, export_glb, material, parse_args, render_preview, reset_scene
from profiles import circle, label, slab

out, preview = parse_args()
reset_scene()
root = empty('PART_ROOT')
white = material('Natural polypropylene', (.72, .75, .73), roughness=.36)
ink = material('TF4 sleeve', (.105, .115, .122), roughness=.42)
resin = material('Plunger graphite', (.18, .19, .20))
# Tip opens at the part origin. Axis along Y, so a hand can approach from above the CPU.
body = cylinder('HANDLE_paste.body', 4.8, 39, (0, 26.5, 0), (90, 0, 0), white, root)
body.data.transform(body.matrix_basis)
body.matrix_basis = Matrix.Identity(4)
finish = empty('Syringe fittings', parent=body)
nozzle = slab('Open nozzle', circle(0, 0, 1.25), 0, 7, white, finish, .1, holes=[circle(0, 0, .68)])
nozzle.rotation_euler.x = radians(-90)
cylinder('Printed barrel sleeve', 4.85, 25, (0, 27, 0), (90, 0, 0), ink, finish)
label('Paste grade', 'TF4', 4.3, (-1.3, 20, 4.89), white, finish, (0, 0, 90))
box('Finger flange', (17, 2, 8.7), (0, 46, 0), 1.2, white, finish)
for w, h in [(1.5, 6.5), (6.5, 1.5)]:
    box('Plunger web', (w, 15, h), (0, 53, 0), .3, resin, finish)
cylinder('Thumb pad', 6.3, 2, (0, 61, 0), (90, 0, 0), white, finish)
body.rotation_euler.x = radians(48)  # Hold the barrel above the CPU for the two diagonal strokes.
export_glb(out)
render_preview(preview, (.8, -.4, 1.5))
