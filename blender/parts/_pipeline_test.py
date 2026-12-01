import sys
from pathlib import Path

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from common import box, cylinder, empty, export_glb, material, parse_args, render_preview, reset_scene


out, preview = parse_args()
reset_scene()
root = empty('PART_ROOT')
body = material('Enamel', (0.06, 0.29, 0.33))
trim = material('Brass', (0.80, 0.45, 0.14), metallic=0.65)
base = box('Tray', (44, 30, 2), (0, 0, 1), 0.5, body, root)
base.data.materials.append(trim)
next(face for face in base.data.polygons if face.normal.z < 0).material_index = 1
for name, y in [('Front', -14), ('Back', 14)]:
    box(name, (44, 2, 14), (0, y, 8), 0.5, body, root)
for name, x in [('Left', -21), ('Right', 21)]:
    box(name, (2, 26, 14), (x, 0, 8), 0.5, body, root)
empty('SLOT_test.a', (0, 0, 2), parent=root)
hinge = cylinder('Hinge', 1.5, 40, (0, 15, 16), rot_deg=(0, 90, 0), mat=trim, parent=root)
# A separately addressable pin shares the hinge's source mesh.
pin = hinge.copy()
bpy.context.collection.objects.link(pin)
pin.name = 'Retained pin'
pin.location.y *= -1
pivot = empty('PIVOT_test.lid', (0, 15, 16), (-38, 0, 0), root)
box('Lid', (45, 31, 2), (0, -15, 1), 0.6, body, pivot)
handle = box('HANDLE_test.open', (12, 4, 3), (0, -27, 3), 0.8, trim, pivot)
box('Grip rib', (10, 2, 1), (0, 0, 2), mat=trim, parent=handle)
export_glb(out, keep={'Retained pin'})
render_preview(preview)
